// @vitest-environment node
//
// Test tích hợp thông báo trên database thật: thông báo cho khách và admin, email, lỗi email không
// làm hỏng nghiệp vụ, đánh dấu đã đọc. Tạo khách, admin và đơn tạm ở ngày +4, xóa sạch sau khi chạy.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import { generateBookingCode } from "./booking-code"
import { addDaysToDateKey, toVnDateKey, vnDateTime } from "./time"

type EmailInput = { to: string; subject: string; text: string }
const sendEmail = vi.fn<(input: EmailInput) => Promise<{ ok: true; delivered: boolean }>>(
  async () => ({ ok: true, delivered: true })
)
vi.mock("@/lib/email", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/email")>()),
  sendEmail,
}))

const hasDb = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDb)("thông báo (cần DATABASE_URL)", { timeout: 60_000 }, async () => {
  const { db } = await import("@/lib/db")
  const { notify } = await import("./notify")
  const { cancelBooking } = await import("./cancel-booking")
  const { createBooking } = await import("./create-booking")
  const { getBellData, markAllNotificationsRead, markNotificationRead } =
    await import("./notifications")

  const date = addDaysToDateKey(toVnDateKey(new Date()), 4)
  const userIds: string[] = []
  let courtId: string
  let minute = 7 * 60
  let adminId: string

  async function createUser(role: "CUSTOMER" | "ADMIN" = "CUSTOMER") {
    const user = await db.user.create({
      data: {
        name: "Khách Test Thông Báo",
        email: `notify-test-${randomUUID()}@example.com`,
        passwordHash: "x",
        emailVerified: new Date(),
        role,
      },
    })
    userIds.push(user.id)
    return user
  }

  async function booking(
    userId: string,
    status: "CONFIRMED" | "PENDING_PAYMENT" = "CONFIRMED",
    expiresAt: Date | null = null
  ) {
    const startAt = vnDateTime(date, minute)
    minute += 30
    return db.booking.create({
      data: {
        code: generateBookingCode(),
        userId,
        courtId,
        startAt,
        endAt: new Date(startAt.getTime() + 30 * 60_000),
        totalPrice: 100_000,
        status,
        expiresAt,
        createdById: userId,
      },
    })
  }

  const notificationsOf = (userId: string) =>
    db.notification.findMany({ where: { userId }, orderBy: { createdAt: "asc" } })

  beforeAll(async () => {
    const courts = await db.court.findMany({ where: { sport: "TENNIS", isActive: true } })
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
    adminId = (await createUser("ADMIN")).id
  })

  beforeEach(() => {
    sendEmail.mockClear()
  })

  afterAll(async () => {
    if (userIds.length === 0) return
    const bookings = await db.booking.findMany({
      where: { userId: { in: userIds } },
      select: { id: true, code: true },
    })
    await db.notification.deleteMany({
      where: { OR: bookings.map((b) => ({ link: { contains: b.code } })) },
    })
    await db.auditLog.deleteMany({ where: { entityId: { in: bookings.map((b) => b.id) } } })
    await db.booking.deleteMany({ where: { userId: { in: userIds } } })
    await db.user.deleteMany({ where: { id: { in: userIds } } })
  })

  it("đặt thành công: khách nhận thông báo + email, admin nhận thông báo đơn mới", async () => {
    const user = await createUser()
    const b = await booking(user.id)

    await notify({ kind: "booking.confirmed", bookingId: b.id })

    const mine = await notificationsOf(user.id)
    expect(mine).toHaveLength(1)
    expect(mine[0]).toMatchObject({
      type: "BOOKING_CONFIRMED",
      link: `/tai-khoan/don-dat/${b.code}`,
    })
    expect(sendEmail).toHaveBeenCalledOnce()
    expect(sendEmail.mock.calls[0][0].to).toBe(user.email)
    expect(sendEmail.mock.calls[0][0].subject).toContain(b.code)

    const forAdmin = await db.notification.findMany({
      where: { userId: adminId, link: { contains: b.code } },
    })
    expect(forAdmin.map((n) => n.type)).toEqual(["ADMIN_NEW_BOOKING"])
  })

  it("khách hủy đơn: khách nhận thông báo hủy + email, admin nhận yêu cầu hoàn tiền", async () => {
    const user = await createUser()
    const b = await booking(user.id)
    const now = new Date(b.startAt.getTime() - 48 * 3_600_000)

    expect((await cancelBooking({ userId: user.id, bookingCode: b.code, now })).ok).toBe(true)

    expect((await notificationsOf(user.id)).map((n) => n.type)).toEqual(["BOOKING_CANCELLED"])
    expect(sendEmail).toHaveBeenCalledOnce()
    const forAdmin = await db.notification.findMany({
      where: { userId: adminId, link: { contains: b.code } },
    })
    expect(forAdmin.map((n) => n.type)).toEqual(["ADMIN_REFUND_REQUEST"])
  })

  it("hủy bị từ chối thì không gửi thông báo nào", async () => {
    const user = await createUser()
    const b = await booking(user.id)
    const tooLate = new Date(b.startAt.getTime() - 3_600_000)
    expect((await cancelBooking({ userId: user.id, bookingCode: b.code, now: tooLate })).ok).toBe(
      false
    )
    expect(await notificationsOf(user.id)).toHaveLength(0)
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it("gửi email lỗi (kể cả ném lỗi) không làm hỏng việc hủy, thông báo vẫn được tạo", async () => {
    sendEmail.mockRejectedValueOnce(new Error("SMTP down"))
    const spy = vi.spyOn(console, "error").mockImplementation(() => {})
    const user = await createUser()
    const b = await booking(user.id)
    const now = new Date(b.startAt.getTime() - 48 * 3_600_000)

    expect((await cancelBooking({ userId: user.id, bookingCode: b.code, now })).ok).toBe(true)
    expect((await db.booking.findUniqueOrThrow({ where: { id: b.id } })).status).toBe(
      "CANCELLED_REFUND_PENDING"
    )
    expect(await notificationsOf(user.id)).toHaveLength(1)
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  it("đơn quá hạn được nhả khi có người đặt: khách cũ nhận thông báo hết hạn + email", async () => {
    const user = await createUser()
    const overdue = await booking(user.id, "PENDING_PAYMENT", new Date(Date.now() - 60_000))

    // Chính khách đó đặt khung giờ khác: createBooking nhả đơn quá hạn của khách này.
    const startAt = vnDateTime(date, 21 * 60)
    const created = await createBooking({
      userId: user.id,
      courtId,
      startAt,
      endAt: new Date(startAt.getTime() + 30 * 60_000),
    })
    expect(created.ok).toBe(true)

    expect((await db.booking.findUniqueOrThrow({ where: { id: overdue.id } })).status).toBe(
      "EXPIRED"
    )
    const mine = await notificationsOf(user.id)
    expect(mine.map((n) => n.type)).toEqual(["BOOKING_EXPIRED"])
    expect(mine[0].link).toBe(`/tai-khoan/don-dat/${overdue.code}`)
    // createBooking nhả mọi đơn quá hạn trong database, kể cả đơn thật đang treo của khách
    // khác, nên chỉ đếm email gửi cho khách của test này.
    const toUser = sendEmail.mock.calls.filter(([input]) => input.to === user.email)
    expect(toUser).toHaveLength(1)
    expect(toUser[0][0].subject).toContain(overdue.code)
  })

  it("đánh dấu đã đọc: chỉ thông báo của chính mình", async () => {
    const user = await createUser()
    const other = await createUser()
    const b1 = await booking(user.id)
    const b2 = await booking(user.id)
    await notify([
      { kind: "payment.failed", bookingId: b1.id, reason: "Khách hàng hủy giao dịch." },
      { kind: "booking.expired", bookingId: b2.id },
    ])

    const bell = await getBellData(user.id)
    expect(bell.unread).toBe(2)
    expect(bell.items[0].title).toContain(b2.code) // mới nhất trước

    expect(await markNotificationRead(other.id, bell.items[0].id)).toBe(0)
    expect(await markNotificationRead(user.id, bell.items[0].id)).toBe(1)
    expect((await getBellData(user.id)).unread).toBe(1)
    expect(await markAllNotificationsRead(user.id)).toBe(1)
    expect((await getBellData(user.id)).unread).toBe(0)
  })
})
