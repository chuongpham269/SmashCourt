// @vitest-environment node
//
// Test trigger thời gian thực trên database thật: mỗi thay đổi đơn/khóa sân phải ghi một tin vào
// realtime.messages (Supabase Realtime gửi tin từ bảng này). Tạo dữ liệu tạm vào ngày +4 và xóa
// sạch sau khi chạy. Tự bỏ qua khi chưa có DATABASE_URL.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { availabilityTopic } from "./availability-topic"
import { generateBookingCode } from "./booking-code"
import { addDaysToDateKey, toVnDateKey, vnDateTime } from "./time"

const hasDb = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDb)(
  "Realtime: trigger báo lịch thay đổi (cần DATABASE_URL)",
  { timeout: 60_000 },
  async () => {
    const { db } = await import("@/lib/db")

    const date = addDaysToDateKey(toVnDateKey(new Date()), 4)
    const nextDate = addDaysToDateKey(date, 1)
    let userId: string
    let court: { id: string; sport: "BADMINTON" | "TENNIS" | "PICKLEBALL" }
    let otherSportCourt: { id: string; sport: "BADMINTON" | "TENNIS" | "PICKLEBALL" }
    let since: Date
    /**
     * Supabase Realtime tự tạo partition theo ngày cho realtime.messages khi project có kết nối
     * Realtime đầu tiên. Chưa có partition thì realtime.send() chỉ ghi cảnh báo, không lưu tin:
     * các kiểm tra nội dung tin sẽ được bỏ qua (thao tác đặt sân vẫn phải chạy bình thường).
     */
    let realtimeReady = false

    /** Tin nhắn gửi lên kênh kể từ `since`. */
    async function messages(topic: string) {
      return db.$queryRaw<{ topic: string; event: string; payload: unknown; private: boolean }[]>`
      SELECT topic, event, payload, private FROM realtime.messages
      WHERE topic = ${topic} AND inserted_at >= ${since}
      ORDER BY inserted_at`
    }

    async function freeCourt(sport: "BADMINTON" | "TENNIS" | "PICKLEBALL") {
      const courts = await db.court.findMany({ where: { sport, isActive: true } })
      for (const c of courts) {
        const busy = await db.booking.count({
          where: {
            courtId: c.id,
            status: { in: ["PENDING_PAYMENT", "CONFIRMED"] },
            startAt: { lt: vnDateTime(date, 22 * 60) },
            endAt: { gt: vnDateTime(date, 7 * 60) },
          },
        })
        if (busy === 0) return { id: c.id, sport }
      }
      throw new Error(`Không tìm được sân ${sport} trống`)
    }

    beforeAll(async () => {
      const user = await db.user.create({
        data: {
          name: "Khách Test Realtime",
          email: `realtime-test-${randomUUID()}@example.com`,
          passwordHash: "x",
          emailVerified: new Date(),
        },
      })
      userId = user.id
      const partitions = await db.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM pg_inherits WHERE inhparent = 'realtime.messages'::regclass`
      realtimeReady = Number(partitions[0].n) > 0
      if (!realtimeReady) {
        console.warn(
          "[realtime test] realtime.messages chưa có partition (chưa từng kết nối Realtime): bỏ qua kiểm tra nội dung tin."
        )
      }
      court = await freeCourt("BADMINTON")
      otherSportCourt = await freeCourt("TENNIS")
    })

    afterAll(async () => {
      if (!userId) return
      await db.booking.deleteMany({ where: { userId } })
      await db.courtBlock.deleteMany({ where: { createdById: userId } })
      await db.user.delete({ where: { id: userId } })
    })

    const newBooking = (startMinute: number, courtId = court.id) => ({
      code: generateBookingCode(),
      userId,
      courtId,
      startAt: vnDateTime(date, startMinute),
      endAt: vnDateTime(date, startMinute + 60),
      totalPrice: 0,
      expiresAt: new Date(Date.now() + 15 * 60_000),
      createdById: userId,
    })

    it("tạo đơn: gửi 1 tin công khai lên kênh môn + ngày, chỉ có môn và ngày", async (ctx) => {
      if (!realtimeReady) ctx.skip()
      since = new Date(Date.now() - 1000)
      await db.booking.create({ data: newBooking(8 * 60) })
      const rows = await messages(availabilityTopic("BADMINTON", date))
      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatchObject({
        event: "changed",
        private: false,
        payload: { sport: "BADMINTON", date },
      })
      // Không gửi nhầm sang môn khác.
      expect(await messages(availabilityTopic("TENNIS", date))).toHaveLength(0)
    })

    it("đổi trạng thái (hết hạn, xác nhận, hủy) gửi tin; sửa cột không liên quan thì không", async (ctx) => {
      if (!realtimeReady) ctx.skip()
      const booking = await db.booking.create({ data: newBooking(10 * 60) })
      since = new Date(Date.now() - 1000)
      await db.booking.update({ where: { id: booking.id }, data: { note: "ghi chú" } })
      expect(await messages(availabilityTopic("BADMINTON", date))).toHaveLength(0)

      await db.booking.update({ where: { id: booking.id }, data: { status: "EXPIRED" } })
      expect(await messages(availabilityTopic("BADMINTON", date))).toHaveLength(1)
    })

    it("dời đơn sang ngày khác và môn khác: báo cả kênh cũ và kênh mới", async (ctx) => {
      if (!realtimeReady) ctx.skip()
      const booking = await db.booking.create({ data: newBooking(12 * 60) })
      since = new Date(Date.now() - 1000)
      await db.booking.update({
        where: { id: booking.id },
        data: {
          courtId: otherSportCourt.id,
          startAt: vnDateTime(nextDate, 12 * 60),
          endAt: vnDateTime(nextDate, 13 * 60),
        },
      })
      expect(await messages(availabilityTopic("BADMINTON", date))).toHaveLength(1)
      expect(await messages(availabilityTopic("TENNIS", nextDate))).toHaveLength(1)
    })

    it("nhiều đơn đổi trong một câu lệnh (như pg_cron): mỗi kênh chỉ 1 tin", async (ctx) => {
      if (!realtimeReady) ctx.skip()
      await db.booking.createMany({ data: [newBooking(14 * 60), newBooking(16 * 60)] })
      since = new Date(Date.now() - 1000)
      await db.booking.updateMany({
        where: {
          userId,
          courtId: court.id,
          startAt: { in: [vnDateTime(date, 14 * 60), vnDateTime(date, 16 * 60)] },
        },
        data: { status: "EXPIRED" },
      })
      expect(await messages(availabilityTopic("BADMINTON", date))).toHaveLength(1)
    })

    it("transaction bị hủy (rollback) thì không có tin nào", async (ctx) => {
      if (!realtimeReady) ctx.skip()
      since = new Date(Date.now() - 1000)
      await db
        .$transaction(async (tx) => {
          await tx.booking.create({ data: newBooking(18 * 60) })
          throw new Error("rollback")
        })
        .catch(() => undefined)
      expect(await messages(availabilityTopic("BADMINTON", date))).toHaveLength(0)
    })

    it("khóa sân kéo dài qua 2 ngày: báo cả 2 ngày; xóa khóa cũng báo", async (ctx) => {
      if (!realtimeReady) ctx.skip()
      since = new Date(Date.now() - 1000)
      const block = await db.courtBlock.create({
        data: {
          courtId: court.id,
          startAt: vnDateTime(date, 20 * 60),
          endAt: vnDateTime(nextDate, 9 * 60),
          reason: "Test bảo trì",
          createdById: userId,
        },
      })
      expect(await messages(availabilityTopic("BADMINTON", date))).toHaveLength(1)
      expect(await messages(availabilityTopic("BADMINTON", nextDate))).toHaveLength(1)

      since = new Date(Date.now() - 1000)
      await db.courtBlock.delete({ where: { id: block.id } })
      expect(await messages(availabilityTopic("BADMINTON", date))).toHaveLength(1)
    })

    it("trigger không bao giờ làm hỏng thao tác đặt sân, kể cả khi chưa gửi được tin", async () => {
      const booking = await db.booking.create({ data: newBooking(19 * 60) })
      await db.booking.update({ where: { id: booking.id }, data: { status: "EXPIRED" } })
      await db.booking.delete({ where: { id: booking.id } })
      expect(await db.booking.count({ where: { id: booking.id } })).toBe(0)
    })
  }
)
