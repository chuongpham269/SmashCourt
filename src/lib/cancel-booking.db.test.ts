// @vitest-environment node
//
// Test tích hợp hủy đơn và lịch sử đặt sân trên database thật. Tạo khách và đơn tạm vào ngày +3,
// xóa sạch sau khi chạy. Tự bỏ qua khi chưa có DATABASE_URL.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { generateBookingCode } from "./booking-code"
import { BOOKING_TABS, bookingTabOf } from "./booking-history"
import { addDaysToDateKey, toVnDateKey, vnDateTime } from "./time"

const hasDb = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDb)(
  "hủy đơn và lịch sử đặt sân (cần DATABASE_URL)",
  { timeout: 60_000 },
  async () => {
    const { db } = await import("@/lib/db")
    const { cancelBooking } = await import("./cancel-booking")
    const { createBooking } = await import("./create-booking")
    const { listUserBookings, tabWhere } = await import("./user-bookings")

    const date = addDaysToDateKey(toVnDateKey(new Date()), 3)
    const userIds: string[] = []
    let courtId: string
    let minute = 7 * 60

    async function createUser() {
      const user = await db.user.create({
        data: {
          name: "Khách Test Hủy Đơn",
          email: `cancel-test-${randomUUID()}@example.com`,
          passwordHash: "x",
          emailVerified: new Date(),
        },
      })
      userIds.push(user.id)
      return user.id
    }

    /** Đơn 30 phút, mỗi lần gọi một khung giờ khác trên cùng sân. */
    async function booking(
      userId: string,
      data: {
        status?: "CONFIRMED" | "PENDING_PAYMENT" | "EXPIRED" | "REFUNDED"
        expiresAt?: Date | null
      } = {}
    ) {
      const startAt = vnDateTime(date, minute)
      minute += 30
      const status = data.status ?? "CONFIRMED"
      return db.booking.create({
        data: {
          code: generateBookingCode(),
          userId,
          courtId,
          startAt,
          endAt: new Date(startAt.getTime() + 30 * 60_000),
          totalPrice: 100_000,
          status,
          expiresAt:
            data.expiresAt !== undefined
              ? data.expiresAt
              : status === "PENDING_PAYMENT"
                ? new Date(Date.now() + 15 * 60_000)
                : null,
          createdById: userId,
        },
      })
    }

    const HOUR = 3_600_000

    beforeAll(async () => {
      const courts = await db.court.findMany({ where: { sport: "BADMINTON", isActive: true } })
      for (const c of courts) {
        const busy = await db.booking.count({
          where: {
            courtId: c.id,
            status: { in: ["PENDING_PAYMENT", "CONFIRMED"] },
            startAt: { lt: vnDateTime(date, 22 * 60) },
            endAt: { gt: vnDateTime(date, 7 * 60) },
          },
        })
        if (busy === 0) {
          courtId = c.id
          break
        }
      }
      if (!courtId) throw new Error("Không tìm được sân trống cho test")
    })

    afterAll(async () => {
      if (userIds.length === 0) return
      const bookings = await db.booking.findMany({
        where: { userId: { in: userIds } },
        select: { id: true, code: true },
      })
      // Thông báo gửi cho admin về các đơn test.
      await db.notification.deleteMany({
        where: { OR: bookings.map((b) => ({ link: { contains: b.code } })) },
      })
      await db.auditLog.deleteMany({ where: { entityId: { in: bookings.map((b) => b.id) } } })
      await db.booking.deleteMany({ where: { userId: { in: userIds } } })
      await db.user.deleteMany({ where: { id: { in: userIds } } })
    })

    it("hủy đúng 24 giờ trước giờ chơi: được; đơn chuyển chờ hoàn tiền, có nhật ký", async () => {
      const userId = await createUser()
      const b = await booking(userId)
      const now = new Date(b.startAt.getTime() - 24 * HOUR)

      expect(await cancelBooking({ userId, bookingCode: b.code, now })).toEqual({ ok: true })
      const after = await db.booking.findUniqueOrThrow({ where: { id: b.id } })
      expect(after.status).toBe("CANCELLED_REFUND_PENDING")
      expect(after.cancelledAt?.getTime()).toBe(now.getTime())
      const log = await db.auditLog.findFirst({
        where: { entityId: b.id, action: "booking.cancel" },
      })
      expect(log?.actorId).toBe(userId)
    })

    it("hủy lúc còn 23 giờ 59 phút: không được, đơn giữ nguyên", async () => {
      const userId = await createUser()
      const b = await booking(userId)
      const now = new Date(b.startAt.getTime() - 24 * HOUR + 60_000)

      expect(await cancelBooking({ userId, bookingCode: b.code, now })).toMatchObject({
        ok: false,
        code: "too_late",
      })
      expect((await db.booking.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("CONFIRMED")
    })

    it("hủy đơn của người khác: bị chặn như đơn không tồn tại", async () => {
      const owner = await createUser()
      const stranger = await createUser()
      const b = await booking(owner)
      const now = new Date(b.startAt.getTime() - 48 * HOUR)

      expect(await cancelBooking({ userId: stranger, bookingCode: b.code, now })).toMatchObject({
        ok: false,
        code: "not_found",
      })
      expect((await db.booking.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("CONFIRMED")
    })

    it("chỉ hủy được đơn đã thanh toán; hủy 2 lần thì lần sau bị chặn", async () => {
      const userId = await createUser()
      const pending = await booking(userId, { status: "PENDING_PAYMENT" })
      const now = new Date(pending.startAt.getTime() - 48 * HOUR)
      expect(await cancelBooking({ userId, bookingCode: pending.code, now })).toMatchObject({
        ok: false,
        code: "not_cancellable",
      })

      const confirmed = await booking(userId)
      expect((await cancelBooking({ userId, bookingCode: confirmed.code, now })).ok).toBe(true)
      expect(await cancelBooking({ userId, bookingCode: confirmed.code, now })).toMatchObject({
        ok: false,
        code: "not_cancellable",
      })
      expect(await cancelBooking({ userId, bookingCode: "abc", now })).toMatchObject({
        code: "not_found",
      })
    })

    it("hủy xong thì sân được nhả: người khác đặt lại được đúng giờ đó", async () => {
      const userId = await createUser()
      const other = await createUser()
      // Đơn thật qua createBooking để chắc chắn sân đang bị giữ.
      const startAt = vnDateTime(date, 20 * 60)
      const endAt = vnDateTime(date, 21 * 60)
      const created = await createBooking({ userId, courtId, startAt, endAt })
      expect(created.ok).toBe(true)
      if (!created.ok) return
      await db.booking.update({
        where: { id: created.booking.id },
        data: { status: "CONFIRMED", expiresAt: null },
      })

      expect((await createBooking({ userId: other, courtId, startAt, endAt })).ok).toBe(false)
      const now = new Date(startAt.getTime() - 48 * HOUR)
      expect((await cancelBooking({ userId, bookingCode: created.booking.code, now })).ok).toBe(
        true
      )
      expect((await createBooking({ userId: other, courtId, startAt, endAt })).ok).toBe(true)
    })

    it("điều kiện tab trong database khớp với cách chia tab trong code", async () => {
      const userId = await createUser()
      const now = new Date()
      await booking(userId) // sắp tới
      await booking(userId, { status: "PENDING_PAYMENT" }) // sắp tới
      await booking(userId, {
        status: "PENDING_PAYMENT",
        expiresAt: new Date(now.getTime() - 1000),
      }) // đã hủy
      await booking(userId, { status: "EXPIRED" })
      await booking(userId, { status: "REFUNDED" })
      // Đơn đã chơi xong (hôm qua), vào khung giờ còn trống của sân.
      const yesterday = addDaysToDateKey(toVnDateKey(now), -1)
      let pastStart: Date | null = null
      for (let m = 7 * 60; m < 22 * 60 && !pastStart; m += 30) {
        const start = vnDateTime(yesterday, m)
        const busy = await db.booking.count({
          where: {
            courtId,
            status: { in: ["PENDING_PAYMENT", "CONFIRMED"] },
            startAt: { lt: new Date(start.getTime() + 30 * 60_000) },
            endAt: { gt: start },
          },
        })
        if (busy === 0) pastStart = start
      }
      if (!pastStart) throw new Error("Hôm qua sân kín lịch")
      await db.booking.create({
        data: {
          code: generateBookingCode(),
          userId,
          courtId,
          startAt: pastStart,
          endAt: new Date(pastStart.getTime() + 30 * 60_000),
          totalPrice: 100_000,
          status: "CONFIRMED",
          createdById: userId,
        },
      })

      const all = await db.booking.findMany({ where: { userId } })
      for (const { slug } of BOOKING_TABS) {
        const inDb = await db.booking.findMany({ where: { userId, ...tabWhere(slug, now) } })
        const inCode = all.filter((b) => bookingTabOf(b, now) === slug)
        expect(inDb.map((b) => b.id).sort()).toEqual(inCode.map((b) => b.id).sort())
      }

      const list = await listUserBookings({ userId, tab: "da-huy", page: 1, now })
      expect(list.counts).toEqual({ "sap-toi": 2, "da-qua": 1, "da-huy": 3 })
      expect(list.bookings).toHaveLength(3)
      // Trang vượt quá thì về trang cuối.
      expect((await listUserBookings({ userId, tab: "sap-toi", page: 99, now })).page).toBe(1)
    })
  }
)
