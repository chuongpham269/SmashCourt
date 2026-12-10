// @vitest-environment node
//
// Test tích hợp đánh giá trên database thật: quyền ở server (chủ đơn, đã chơi xong, mỗi đơn
// một đánh giá) và đánh giá bị ẩn không tính vào điểm. Tạo khách, đơn, đánh giá tạm vào hôm qua
// trên một sân, xóa sạch sau khi chạy. Tự bỏ qua khi chưa có DATABASE_URL.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { generateBookingCode } from "./booking-code"
import { addDaysToDateKey, toVnDateKey, vnDateTime } from "./time"

// cacheLife/cacheTag chỉ chạy được bên trong Next.js; trong test thì bỏ qua.
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }))

const hasDb = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDb)("đánh giá sân (cần DATABASE_URL)", { timeout: 60_000 }, async () => {
  const { db } = await import("@/lib/db")
  const { submitReview } = await import("./submit-review")
  const { getCourtReviewStats, getCourtReviewsPage } = await import("./courts")

  const userIds: string[] = []
  let courtId: string
  const slots: Date[] = []

  async function createUser() {
    const user = await db.user.create({
      data: {
        name: "Khách Test Đánh Giá",
        email: `review-test-${randomUUID()}@example.com`,
        passwordHash: "x",
        emailVerified: new Date(),
      },
    })
    userIds.push(user.id)
    return user.id
  }

  /** Đơn 30 phút (đã chơi xong) vào một khung còn trống của hôm qua. */
  async function booking(
    userId: string,
    opts: { status?: "CONFIRMED" | "CANCELLED_REFUND_PENDING" } = {}
  ) {
    const startAt = slots.shift()
    if (!startAt) throw new Error("Hết khung giờ trống cho test")
    return db.booking.create({
      data: {
        code: generateBookingCode(),
        userId,
        courtId,
        startAt,
        endAt: new Date(startAt.getTime() + 30 * 60_000),
        totalPrice: 100_000,
        status: opts.status ?? "CONFIRMED",
        createdById: userId,
      },
    })
  }

  beforeAll(async () => {
    // Sân pickleball có ít đơn hôm qua nhất, và các khung 30 phút còn trống của sân đó.
    const yesterday = addDaysToDateKey(toVnDateKey(new Date()), -1)
    const courts = await db.court.findMany({ where: { sport: "PICKLEBALL", isActive: true } })
    let best: { id: string; free: Date[] } | null = null
    for (const c of courts) {
      const taken = await db.booking.findMany({
        where: {
          courtId: c.id,
          status: { in: ["PENDING_PAYMENT", "CONFIRMED"] },
          startAt: { lt: vnDateTime(yesterday, 22 * 60) },
          endAt: { gt: vnDateTime(yesterday, 7 * 60) },
        },
        select: { startAt: true, endAt: true },
      })
      const free: Date[] = []
      for (let m = 7 * 60; m < 22 * 60; m += 30) {
        const s = vnDateTime(yesterday, m)
        const e = new Date(s.getTime() + 30 * 60_000)
        if (!taken.some((t) => t.startAt < e && t.endAt > s)) free.push(s)
      }
      if (!best || free.length > best.free.length) best = { id: c.id, free }
    }
    if (!best || best.free.length < 10) throw new Error("Không đủ khung trống cho test")
    courtId = best.id
    slots.push(...best.free)
  })

  afterAll(async () => {
    if (userIds.length === 0) return
    const reviews = await db.review.findMany({ where: { userId: { in: userIds } } })
    await db.auditLog.deleteMany({ where: { entityId: { in: reviews.map((r) => r.id) } } })
    await db.review.deleteMany({ where: { userId: { in: userIds } } })
    await db.booking.deleteMany({ where: { userId: { in: userIds } } })
    await db.user.deleteMany({ where: { id: { in: userIds } } })
  })

  it("chủ đơn đánh giá đơn đã chơi xong: được, có nhật ký", async () => {
    const userId = await createUser()
    const b = await booking(userId)
    const result = await submitReview({ userId, bookingCode: b.code, rating: 4, comment: "Ổn" })
    expect(result).toEqual({ ok: true, courtId })
    const review = await db.review.findUniqueOrThrow({ where: { bookingId: b.id } })
    expect(review).toMatchObject({ rating: 4, comment: "Ổn", userId, courtId, isHidden: false })
    expect(
      await db.auditLog.count({ where: { entityId: review.id, action: "review.create" } })
    ).toBe(1)
  })

  it("đánh giá đơn của người khác: bị chặn như đơn không tồn tại", async () => {
    const owner = await createUser()
    const stranger = await createUser()
    const b = await booking(owner)
    expect(
      await submitReview({ userId: stranger, bookingCode: b.code, rating: 1, comment: "" })
    ).toMatchObject({ ok: false, code: "not_found" })
    expect(await db.review.count({ where: { bookingId: b.id } })).toBe(0)
  })

  it("đơn chưa chơi hoặc đã hủy: bị chặn", async () => {
    const userId = await createUser()
    // Giả lập "bây giờ" là 1 phút trước khi đơn kết thúc.
    const playing = await booking(userId)
    const now = new Date(playing.endAt.getTime() - 60_000)
    expect(
      await submitReview({ userId, bookingCode: playing.code, rating: 5, comment: "", now })
    ).toMatchObject({ code: "not_finished" })
    const cancelled = await booking(userId, { status: "CANCELLED_REFUND_PENDING" })
    expect(
      await submitReview({ userId, bookingCode: cancelled.code, rating: 5, comment: "" })
    ).toMatchObject({ code: "not_confirmed" })
  })

  it("mỗi đơn một đánh giá, kể cả khi gửi 2 lần cùng lúc", async () => {
    const userId = await createUser()
    const b = await booking(userId)
    const results = await Promise.all([
      submitReview({ userId, bookingCode: b.code, rating: 5, comment: "Lần 1" }),
      submitReview({ userId, bookingCode: b.code, rating: 3, comment: "Lần 2" }),
    ])
    expect(results.filter((r) => r.ok)).toHaveLength(1)
    expect(results.find((r) => !r.ok)).toMatchObject({ code: "already_reviewed" })
    expect(
      await submitReview({ userId, bookingCode: b.code, rating: 2, comment: "" })
    ).toMatchObject({ code: "already_reviewed" })
    expect(await db.review.count({ where: { bookingId: b.id } })).toBe(1)
  })

  it("đánh giá bị ẩn không hiện và không tính vào điểm trung bình", async () => {
    const before = await getCourtReviewStats(courtId)
    const userId = await createUser()
    const b = await booking(userId)
    await submitReview({ userId, bookingCode: b.code, rating: 1, comment: "Bị ẩn" })
    const review = await db.review.findUniqueOrThrow({ where: { bookingId: b.id } })

    const withIt = await getCourtReviewStats(courtId)
    expect(withIt.count).toBe(before.count + 1)
    expect(withIt.counts[1]).toBe(before.counts[1] + 1)

    await db.review.update({ where: { id: review.id }, data: { isHidden: true } })
    const hidden = await getCourtReviewStats(courtId)
    expect(hidden).toEqual(before)
    const firstPage = await getCourtReviewsPage(courtId, 1)
    expect(firstPage.items.some((r) => r.id === review.id)).toBe(false)
  })
})
