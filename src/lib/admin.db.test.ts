// @vitest-environment node
//
// Test tích hợp các thao tác quản trị (bước 14) trên database thật: khóa sân trùng đơn, không xóa
// sân đã có đơn, ẩn/hiện đánh giá, ngày lễ trùng, bảng giá; mọi thao tác ghi AuditLog.
// Dùng admin, sân, đơn tạm; xóa sạch sau khi chạy. Tự bỏ qua khi chưa có DATABASE_URL.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { generateBookingCode } from "./booking-code"
import { addDaysToDateKey, toVnDateKey, vnDateTime } from "./time"

vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }))

const hasDb = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDb)("thao tác quản trị (cần DATABASE_URL)", { timeout: 60_000 }, async () => {
  const { db } = await import("@/lib/db")
  const { createCourtBlocks, deleteCourtBlock } = await import("./admin-blocks")
  const { createCourt, deleteCourt, setCourtActive, updateCourt } = await import("./admin-courts")
  const { createHoliday, deleteHoliday } = await import("./admin-holidays")
  const { createPriceRule, deletePriceRule, updatePriceRule } = await import("./admin-prices")
  const { setReviewHidden } = await import("./admin-reviews")

  const tag = randomUUID().slice(0, 8)
  let adminId: string
  const courtIds: string[] = []
  const tomorrow = addDaysToDateKey(toVnDateKey(new Date()), 1)
  const yesterday = addDaysToDateKey(toVnDateKey(new Date()), -1)

  const courtData = (name: string) => ({
    name,
    sport: "PICKLEBALL" as const,
    surface: "Test",
    indoor: true,
    description: "",
    amenities: [],
    sortOrder: 999,
    isActive: false, // ẩn để khách không thấy sân tạm
  })

  async function newCourt(suffix: string) {
    const result = await createCourt(courtData(`Test ${tag} ${suffix}`), adminId)
    if (!result.ok) throw new Error(result.message)
    courtIds.push(result.id)
    return result.id
  }

  const auditOf = (entityId: string) =>
    db.auditLog.findMany({ where: { entityId }, orderBy: { createdAt: "asc" } })

  beforeAll(async () => {
    const admin = await db.user.create({
      data: {
        name: "Admin Test",
        email: `admin-test-${tag}@example.com`,
        passwordHash: "x",
        role: "ADMIN",
        emailVerified: new Date(),
      },
    })
    adminId = admin.id
  })

  afterAll(async () => {
    await db.review.deleteMany({ where: { courtId: { in: courtIds } } })
    await db.booking.deleteMany({ where: { courtId: { in: courtIds } } })
    await db.court.deleteMany({ where: { id: { in: courtIds } } })
    await db.holiday.deleteMany({ where: { name: { startsWith: `Test ${tag}` } } })
    await db.auditLog.deleteMany({ where: { actorId: adminId } })
    await db.user.deleteMany({ where: { id: adminId } })
  })

  it("thêm/sửa sân ghi nhật ký; trùng tên trong môn bị từ chối", async () => {
    const id = await newCourt("A")
    const dup = await createCourt(courtData(`Test ${tag} A`), adminId)
    expect(dup).toMatchObject({ ok: false, code: "duplicate", field: "name" })

    const updated = await updateCourt(id, { ...courtData(`Test ${tag} A2`) }, adminId)
    expect(updated.ok).toBe(true)
    expect((await auditOf(id)).map((a) => a.action)).toEqual(["court.create", "court.update"])
  })

  it("khóa sân trùng đơn: lần đầu chỉ liệt kê đơn, xác nhận mới khóa", async () => {
    const courtId = await newCourt("B")
    const booking = await db.booking.create({
      data: {
        code: generateBookingCode(),
        userId: adminId,
        courtId,
        startAt: vnDateTime(tomorrow, 8 * 60),
        endAt: vnDateTime(tomorrow, 9 * 60),
        totalPrice: 100_000,
        status: "CONFIRMED",
        createdById: adminId,
      },
    })
    const input = {
      courtIds: [courtId],
      startAt: vnDateTime(tomorrow, 7 * 60),
      endAt: vnDateTime(tomorrow, 10 * 60),
      reason: "Bảo trì",
    }

    const first = await createCourtBlocks({ ...input, confirmConflicts: false }, adminId)
    expect(first).toMatchObject({ ok: false, code: "conflicts" })
    if (first.ok || first.code !== "conflicts") throw new Error("unreachable")
    expect(first.conflicts.map((c) => c.code)).toEqual([booking.code])
    expect(await db.courtBlock.count({ where: { courtId } })).toBe(0)

    const second = await createCourtBlocks({ ...input, confirmConflicts: true }, adminId)
    expect(second).toMatchObject({ ok: true, count: 1 })
    const block = await db.courtBlock.findFirstOrThrow({ where: { courtId } })
    const [log] = await auditOf(block.id)
    expect(log.action).toBe("court_block.create")
    expect(log.after).toMatchObject({ reason: "Bảo trì", conflictingBookings: [booking.code] })

    // Đơn giữ nguyên.
    expect((await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe(
      "CONFIRMED"
    )

    // Khoảng không trùng đơn thì khóa ngay.
    const free = await createCourtBlocks(
      {
        ...input,
        startAt: vnDateTime(tomorrow, 18 * 60),
        endAt: vnDateTime(tomorrow, 20 * 60),
        confirmConflicts: false,
      },
      adminId
    )
    expect(free).toMatchObject({ ok: true, conflicts: [] })

    // Gỡ khóa ghi nhật ký.
    expect(await deleteCourtBlock(block.id, adminId)).toEqual({ ok: true })
    expect((await auditOf(block.id)).map((a) => a.action)).toEqual([
      "court_block.create",
      "court_block.delete",
    ])

    // Sân đã có đơn: không xóa được, không đổi được môn; ẩn thì báo số đơn sắp tới.
    expect(await deleteCourt(courtId, adminId)).toMatchObject({ ok: false, code: "has_bookings" })
    const changeSport = await updateCourt(
      courtId,
      { ...courtData(`Test ${tag} B`), sport: "TENNIS" as never },
      adminId
    )
    expect(changeSport).toMatchObject({ ok: false, code: "sport_locked" })
    await db.court.update({ where: { id: courtId }, data: { isActive: true } })
    expect(await setCourtActive(courtId, false, adminId)).toEqual({
      ok: true,
      upcomingBookings: 1,
    })
    expect((await auditOf(courtId)).map((a) => a.action)).toContain("court.hide")
  })

  it("khóa sân: từ chối khoảng đã qua", async () => {
    const result = await createCourtBlocks(
      {
        courtIds: [courtIds[0]],
        startAt: vnDateTime(yesterday, 7 * 60),
        endAt: vnDateTime(yesterday, 9 * 60),
        reason: "",
        confirmConflicts: false,
      },
      adminId
    )
    expect(result).toMatchObject({ ok: false, code: "invalid" })
  })

  it("xóa hẳn sân chưa có đơn (kèm giá riêng, lịch khóa)", async () => {
    const id = await newCourt("C")
    await createPriceRule(
      {
        sport: "PICKLEBALL",
        courtId: id,
        dayType: "WEEKDAY",
        start: 17 * 60,
        end: 21 * 60,
        pricePerHour: 200_000,
      },
      adminId
    )
    expect(await deleteCourt(id, adminId)).toMatchObject({ ok: true })
    expect(await db.court.findUnique({ where: { id } })).toBeNull()
    expect(await db.priceRule.count({ where: { courtId: id } })).toBe(0)
    expect((await auditOf(id)).map((a) => a.action)).toEqual(["court.create", "court.delete"])
  })

  it("bảng giá: thêm, sửa, xóa đều ghi nhật ký; giá riêng phải đúng môn của sân", async () => {
    const courtId = courtIds[0]
    const wrong = await createPriceRule(
      { sport: "TENNIS", courtId, dayType: "WEEKDAY", start: 420, end: 600, pricePerHour: 1000 },
      adminId
    )
    expect(wrong).toEqual({ ok: false, message: "Sân không thuộc môn này." })

    const data = {
      sport: "PICKLEBALL" as const,
      courtId,
      dayType: "HOLIDAY" as const,
      start: 420,
      end: 600,
      pricePerHour: 90_000,
    }
    const created = await createPriceRule(data, adminId)
    if (!created.ok) throw new Error(created.message)
    expect((await updatePriceRule(created.id, { ...data, pricePerHour: 95_000 }, adminId)).ok).toBe(
      true
    )
    expect(await updatePriceRule(created.id, { ...data, courtId: null }, adminId)).toMatchObject({
      ok: false,
    })
    expect((await deletePriceRule(created.id, adminId)).ok).toBe(true)
    const logs = await auditOf(created.id)
    expect(logs.map((a) => a.action)).toEqual([
      "price_rule.create",
      "price_rule.update",
      "price_rule.delete",
    ])
    expect(logs[1].before).toMatchObject({ pricePerHour: 90_000 })
    expect(logs[1].after).toMatchObject({ pricePerHour: 95_000 })
  })

  it("ngày lễ: không thêm trùng ngày; xóa ghi nhật ký", async () => {
    // Ngày xa trong tương lai để không đụng ngày lễ thật.
    const date = `2099-0${(parseInt(tag, 16) % 9) + 1}-15`
    expect(await createHoliday({ date, name: `Test ${tag}` }, adminId)).toEqual({ ok: true })
    expect(await createHoliday({ date, name: `Test ${tag} 2` }, adminId)).toMatchObject({
      ok: false,
      field: "date",
    })
    const holiday = await db.holiday.findFirstOrThrow({ where: { name: `Test ${tag}` } })
    expect(await deleteHoliday(holiday.id, adminId)).toEqual({ ok: true })
    expect((await auditOf(holiday.id)).map((a) => a.action)).toEqual([
      "holiday.create",
      "holiday.delete",
    ])
  })

  it("ẩn rồi hiện đánh giá, ghi nhật ký", async () => {
    const courtId = courtIds[0]
    const booking = await db.booking.create({
      data: {
        code: generateBookingCode(),
        userId: adminId,
        courtId,
        startAt: vnDateTime(yesterday, 8 * 60),
        endAt: vnDateTime(yesterday, 9 * 60),
        totalPrice: 100_000,
        status: "CONFIRMED",
        createdById: adminId,
      },
    })
    const review = await db.review.create({
      data: { bookingId: booking.id, userId: adminId, courtId, rating: 1, comment: "spam" },
    })
    expect(await setReviewHidden(review.id, true, adminId)).toEqual({ ok: true, courtId })
    expect((await db.review.findUniqueOrThrow({ where: { id: review.id } })).isHidden).toBe(true)
    // Gọi lại với cùng trạng thái không ghi thêm nhật ký.
    await setReviewHidden(review.id, true, adminId)
    await setReviewHidden(review.id, false, adminId)
    expect((await auditOf(review.id)).map((a) => a.action)).toEqual(["review.hide", "review.show"])
  })
})
