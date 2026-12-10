// @vitest-environment node
//
// Test tích hợp tạo đơn trên database thật. Tạo khách tạm, đặt trên một sân thật vào khung giờ
// còn trống của ngày +5, và xóa sạch mọi thứ đã tạo sau khi chạy. Tự bỏ qua khi chưa có DATABASE_URL.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { isBookingCode } from "./booking-code"
import { addDaysToDateKey, toVnDateKey, vnDateTime } from "./time"

const hasDb = Boolean(process.env.DATABASE_URL)
const H = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number)
  return h * 60 + m
}

describe.skipIf(!hasDb)("createBooking (cần DATABASE_URL)", { timeout: 60_000 }, async () => {
  const { db } = await import("@/lib/db")
  const { createBooking, isOverlapViolation, SLOT_TAKEN_MESSAGE } = await import("./create-booking")
  const { getPriceQuote } = await import("./price-quote")

  const userIds: string[] = []
  let courtId: string
  let otherCourtIds: string[] = []
  const date = addDaysToDateKey(toVnDateKey(new Date()), 5)
  const at = (hhmm: string) => vnDateTime(date, H(hhmm))

  async function createUser() {
    const user = await db.user.create({
      data: {
        name: "Khách Test Đặt Sân",
        email: `booking-test-${randomUUID()}@example.com`,
        passwordHash: "x",
        emailVerified: new Date(),
      },
    })
    userIds.push(user.id)
    return user.id
  }

  /** Sân tennis không có đơn hay khóa nào trong ngày test (07:00-22:00). */
  async function freeCourts(count: number) {
    const courts = await db.court.findMany({
      where: { sport: "TENNIS", isActive: true },
      orderBy: { sortOrder: "desc" },
    })
    const dayStart = at("07:00")
    const dayEnd = at("22:00")
    const free: string[] = []
    for (const court of courts) {
      const [bookings, blocks] = await Promise.all([
        db.booking.count({
          where: {
            courtId: court.id,
            status: { in: ["PENDING_PAYMENT", "CONFIRMED"] },
            startAt: { lt: dayEnd },
            endAt: { gt: dayStart },
          },
        }),
        db.courtBlock.count({
          where: { courtId: court.id, startAt: { lt: dayEnd }, endAt: { gt: dayStart } },
        }),
      ])
      if (bookings === 0 && blocks === 0) free.push(court.id)
      if (free.length === count) break
    }
    if (free.length < count) throw new Error("Không tìm đủ sân trống cho test")
    return free
  }

  beforeAll(async () => {
    ;[courtId, ...otherCourtIds] = await freeCourts(3)
  })

  afterAll(async () => {
    if (userIds.length === 0) return
    const bookings = await db.booking.findMany({
      where: { userId: { in: userIds } },
      select: { id: true },
    })
    const ids = [...bookings.map((b) => b.id), ...userIds]
    await db.auditLog.deleteMany({ where: { entityId: { in: ids } } })
    await db.auditLog.deleteMany({ where: { actorId: { in: userIds } } })
    await db.booking.deleteMany({ where: { userId: { in: userIds } } })
    await db.courtBlock.deleteMany({ where: { createdById: { in: userIds } } })
    await db.user.deleteMany({ where: { id: { in: userIds } } })
  })

  it("đặt thành công: đơn chờ thanh toán, giữ 15 phút, mã ngắn, giá tính ở server, có nhật ký", async () => {
    const userId = await createUser()
    const now = new Date()
    const result = await createBooking({
      userId,
      courtId,
      startAt: at("08:00"),
      endAt: at("09:30"),
      now,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const booking = await db.booking.findUniqueOrThrow({ where: { id: result.booking.id } })
    expect(booking.status).toBe("PENDING_PAYMENT")
    expect(booking.expiresAt?.getTime()).toBe(now.getTime() + 15 * 60_000)
    expect(isBookingCode(booking.code)).toBe(true)
    expect(booking.createdById).toBe(userId)

    const quote = await getPriceQuote({ courtId, startAt: at("08:00"), endAt: at("09:30") })
    expect(quote.ok && booking.totalPrice).toBe(quote.ok && quote.quote.total)

    const audit = await db.auditLog.findFirst({
      where: { entityId: booking.id, action: "booking.create" },
    })
    expect(audit?.actorId).toBe(userId)
  })

  it("từng quy tắc thời gian bị vi phạm đều bị chặn", async () => {
    const userId = await createUser()
    const now = new Date()
    const tryBook = (startAt: Date, endAt: Date) =>
      createBooking({ userId, courtId, startAt, endAt, now })

    expect(await tryBook(at("10:00"), at("12:30"))).toMatchObject({ ok: false, code: "duration" })
    expect(await tryBook(at("06:30"), at("07:30"))).toMatchObject({
      ok: false,
      code: "opening_hours",
    })
    expect(await tryBook(at("21:30"), at("22:30"))).toMatchObject({
      ok: false,
      code: "opening_hours",
    })
    expect(await tryBook(new Date(at("10:00").getTime() + 15 * 60_000), at("11:00"))).toMatchObject(
      { ok: false, code: "slot_alignment" }
    )

    const farDate = addDaysToDateKey(toVnDateKey(now), 8)
    expect(
      await tryBook(vnDateTime(farDate, H("10:00")), vnDateTime(farDate, H("11:00")))
    ).toMatchObject({ ok: false, code: "too_far_ahead" })

    // Còn 30 phút nữa là tới giờ chơi (giả lập "bây giờ" là 09:30 ngày test, không phụ thuộc
    // giờ thật lúc chạy test).
    expect(
      await createBooking({
        userId,
        courtId,
        startAt: at("10:00"),
        endAt: at("11:00"),
        now: new Date(at("10:00").getTime() - 30 * 60_000),
      })
    ).toMatchObject({ ok: false, code: "too_soon" })

    expect(await db.booking.count({ where: { userId } })).toBe(0)
  })

  it("sân không tồn tại và sân đang bị khóa", async () => {
    const userId = await createUser()
    expect(
      await createBooking({
        userId,
        courtId: randomUUID(),
        startAt: at("10:00"),
        endAt: at("11:00"),
      })
    ).toMatchObject({ ok: false, code: "court_not_found" })

    await db.courtBlock.create({
      data: {
        courtId,
        startAt: at("12:15"),
        endAt: at("12:45"),
        reason: "Test bảo trì",
        createdById: userId,
      },
    })
    expect(
      await createBooking({ userId, courtId, startAt: at("11:30"), endAt: at("12:30") })
    ).toMatchObject({ ok: false, code: "court_blocked" })
  })

  it("trùng giờ với đơn đang giữ thì báo khung giờ vừa có người đặt", async () => {
    const [a, b] = [await createUser(), await createUser()]
    expect(
      (await createBooking({ userId: a, courtId, startAt: at("14:00"), endAt: at("15:00") })).ok
    ).toBe(true)
    expect(
      await createBooking({ userId: b, courtId, startAt: at("14:30"), endAt: at("15:30") })
    ).toEqual({ ok: false, code: "slot_taken", message: SLOT_TAKEN_MESSAGE })
    // Liền kề thì được.
    expect(
      (await createBooking({ userId: b, courtId, startAt: at("15:00"), endAt: at("16:00") })).ok
    ).toBe(true)
  })

  it("2 request đồng thời cùng sân cùng giờ: chỉ 1 thành công", async () => {
    const users = await Promise.all([createUser(), createUser(), createUser(), createUser()])
    const results = await Promise.all(
      users.map((userId) =>
        createBooking({ userId, courtId, startAt: at("17:00"), endAt: at("18:00") })
      )
    )
    expect(results.filter((r) => r.ok)).toHaveLength(1)
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && r.code === "slot_taken")).toBe(true)
    const rows = await db.booking.count({
      where: { courtId, startAt: at("17:00"), status: "PENDING_PAYMENT" },
    })
    expect(rows).toBe(1)
  })

  it("database tự chặn đơn trùng (lỗi 23P01) kể cả khi bỏ qua kiểm tra ở ứng dụng", async () => {
    const userId = await createUser()
    const data = {
      userId,
      courtId,
      startAt: at("19:00"),
      endAt: at("20:00"),
      totalPrice: 0,
      expiresAt: new Date(Date.now() + 15 * 60_000),
      createdById: userId,
    }
    await db.booking.create({ data: { ...data, code: `T${randomUUID().slice(0, 7)}` } })
    const error = await db.booking
      .create({ data: { ...data, code: `T${randomUUID().slice(0, 7)}` } })
      .catch((e: unknown) => e)
    expect(isOverlapViolation(error)).toBe(true)
  })

  it("khách đã có 3 đơn đang hoạt động thì đơn thứ 4 bị chặn", async () => {
    const userId = await createUser()
    const slots = [
      [otherCourtIds[0], "08:00", "09:00"],
      [otherCourtIds[0], "10:00", "11:00"],
      [otherCourtIds[1], "08:00", "09:00"],
    ] as const
    for (const [court, start, end] of slots) {
      const r = await createBooking({ userId, courtId: court, startAt: at(start), endAt: at(end) })
      expect(r.ok).toBe(true)
    }
    expect(
      await createBooking({
        userId,
        courtId: otherCourtIds[1],
        startAt: at("10:00"),
        endAt: at("11:00"),
      })
    ).toMatchObject({ ok: false, code: "too_many_active" })
  })

  it("đơn chờ thanh toán đã quá hạn không chặn đơn mới và không tính vào giới hạn 3 đơn", async () => {
    const [old, fresh] = [await createUser(), await createUser()]
    const past = new Date(Date.now() - 60_000)
    // Đơn cũ đã quá hạn thanh toán nhưng cron chưa kịp chuyển sang EXPIRED.
    const stale = await db.booking.create({
      data: {
        code: `T${randomUUID().slice(0, 7)}`,
        userId: old,
        courtId: otherCourtIds[1],
        startAt: at("13:00"),
        endAt: at("14:00"),
        totalPrice: 0,
        expiresAt: past,
        createdById: old,
      },
    })
    const result = await createBooking({
      userId: fresh,
      courtId: otherCourtIds[1],
      startAt: at("13:00"),
      endAt: at("14:00"),
    })
    expect(result.ok).toBe(true)
    expect((await db.booking.findUniqueOrThrow({ where: { id: stale.id } })).status).toBe("EXPIRED")
    expect(
      await db.auditLog.count({ where: { entityId: stale.id, action: "booking.expire" } })
    ).toBe(1)

    // Khách có 2 đơn quá hạn + 2 đơn còn hạn vẫn đặt được đơn thứ 3.
    const user = await createUser()
    for (const start of ["16:00", "17:00"]) {
      await db.booking.create({
        data: {
          code: `T${randomUUID().slice(0, 7)}`,
          userId: user,
          courtId: otherCourtIds[1],
          startAt: at(start),
          endAt: new Date(at(start).getTime() + 1_800_000),
          totalPrice: 0,
          expiresAt: past,
          createdById: user,
        },
      })
    }
    for (const start of ["19:00", "20:00", "21:00"]) {
      const r = await createBooking({
        userId: user,
        courtId: otherCourtIds[1],
        startAt: at(start),
        endAt: new Date(at(start).getTime() + 1_800_000),
      })
      expect(r.ok).toBe(true)
    }
  })

  it("hàm expire_pending_bookings() (pg_cron gọi mỗi phút) nhả đơn quá hạn và ghi nhật ký", async () => {
    const userId = await createUser()
    const stale = await db.booking.create({
      data: {
        code: `T${randomUUID().slice(0, 7)}`,
        userId,
        courtId,
        startAt: at("20:00"),
        endAt: at("21:00"),
        totalPrice: 0,
        expiresAt: new Date(Date.now() - 1000),
        createdById: userId,
      },
    })
    const fresh = await db.booking.create({
      data: {
        code: `T${randomUUID().slice(0, 7)}`,
        userId,
        courtId,
        startAt: at("21:00"),
        endAt: at("22:00"),
        totalPrice: 0,
        expiresAt: new Date(Date.now() + 10 * 60_000),
        createdById: userId,
      },
    })
    const [{ count }] = await db.$queryRaw<{ count: number }[]>`
      SELECT public.expire_pending_bookings() AS count`
    expect(count).toBeGreaterThanOrEqual(1)
    const statuses = await db.booking.findMany({
      where: { id: { in: [stale.id, fresh.id] } },
      select: { id: true, status: true },
    })
    expect(Object.fromEntries(statuses.map((b) => [b.id, b.status]))).toEqual({
      [stale.id]: "EXPIRED",
      [fresh.id]: "PENDING_PAYMENT",
    })
    const log = await db.auditLog.findFirst({
      where: { entityId: stale.id, action: "booking.expire" },
    })
    expect(log?.actorId).toBeNull()
  })
})
