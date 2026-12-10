// @vitest-environment node
//
// Test tích hợp thanh toán VNPay trên database thật, với khóa VNPay giả (không gọi VNPay).
// Tạo khách và đơn tạm vào ngày +6, xóa sạch sau khi chạy. Tự bỏ qua khi chưa có DATABASE_URL.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { generateBookingCode } from "./booking-code"
import { addDaysToDateKey, toVnDateKey, vnDateTime } from "./time"
import { sign, type VnpParams } from "./vnpay"

const hasDb = Boolean(process.env.DATABASE_URL)
const TMN = "TESTTMN1"
const SECRET = "TEST-SECRET-FOR-IPN-0123456789"

describe.skipIf(!hasDb)("thanh toán VNPay (cần DATABASE_URL)", { timeout: 60_000 }, async () => {
  const saved = { tmn: process.env.VNPAY_TMN_CODE, secret: process.env.VNPAY_HASH_SECRET }
  process.env.VNPAY_TMN_CODE = TMN
  process.env.VNPAY_HASH_SECRET = SECRET

  const { db } = await import("@/lib/db")
  const { startVnpayPayment, handleVnpayIpn } = await import("./payments")

  const date = addDaysToDateKey(toVnDateKey(new Date()), 6)
  const userIds: string[] = []
  let courtId: string
  let hour = 7

  /** Đơn chờ thanh toán mới, mỗi đơn một khung 30 phút khác nhau trên cùng sân. */
  async function pendingBooking(overrides: { expiresAt?: Date; status?: "EXPIRED" } = {}) {
    const user = await db.user.create({
      data: {
        name: "Khách Test Thanh Toán",
        email: `pay-test-${randomUUID()}@example.com`,
        passwordHash: "x",
        emailVerified: new Date(),
      },
    })
    userIds.push(user.id)
    const startMinute = hour * 60
    hour += 1
    const booking = await db.booking.create({
      data: {
        code: generateBookingCode(),
        userId: user.id,
        courtId,
        startAt: vnDateTime(date, startMinute),
        endAt: vnDateTime(date, startMinute + 30),
        totalPrice: 125_000,
        status: overrides.status ?? "PENDING_PAYMENT",
        expiresAt: overrides.expiresAt ?? new Date(Date.now() + 15 * 60_000),
        createdById: user.id,
      },
    })
    return { userId: user.id, booking }
  }

  async function startPayment(userId: string, bookingCode: string) {
    const result = await startVnpayPayment({ userId, bookingCode, ipAddr: "127.0.0.1" })
    if (!result.ok) throw new Error(result.message)
    return result
  }

  /** Tham số IPN đã ký như VNPay gửi. */
  function ipn(txnRef: string, overrides: VnpParams = {}, secret = SECRET): VnpParams {
    const params: VnpParams = {
      vnp_Amount: "12500000",
      vnp_BankCode: "NCB",
      vnp_BankTranNo: "VNP14000000",
      vnp_CardType: "ATM",
      vnp_OrderInfo: "Thanh toan don dat san",
      vnp_PayDate: "20261216100000",
      vnp_ResponseCode: "00",
      vnp_TmnCode: TMN,
      vnp_TransactionNo: "14000000",
      vnp_TransactionStatus: "00",
      vnp_TxnRef: txnRef,
      ...overrides,
    }
    return { ...params, vnp_SecureHash: sign(params, secret), vnp_SecureHashType: "SHA512" }
  }

  beforeAll(async () => {
    const dayStart = vnDateTime(date, 7 * 60)
    const dayEnd = vnDateTime(date, 22 * 60)
    const courts = await db.court.findMany({
      where: { sport: "PICKLEBALL", isActive: true },
      orderBy: { sortOrder: "desc" },
    })
    for (const court of courts) {
      const busy = await db.booking.count({
        where: {
          courtId: court.id,
          status: { in: ["PENDING_PAYMENT", "CONFIRMED"] },
          startAt: { lt: dayEnd },
          endAt: { gt: dayStart },
        },
      })
      if (busy === 0) {
        courtId = court.id
        break
      }
    }
    if (!courtId) throw new Error("Không tìm được sân trống cho test")
  })

  afterAll(async () => {
    process.env.VNPAY_TMN_CODE = saved.tmn
    process.env.VNPAY_HASH_SECRET = saved.secret
    if (userIds.length === 0) return
    const bookings = await db.booking.findMany({
      where: { userId: { in: userIds } },
      select: { id: true, code: true, payments: { select: { id: true } } },
    })
    // Thông báo gửi cho admin về các đơn test.
    await db.notification.deleteMany({
      where: { OR: bookings.map((b) => ({ link: { contains: b.code } })) },
    })
    const ids = bookings.flatMap((b) => [b.id, ...b.payments.map((p) => p.id)])
    await db.auditLog.deleteMany({ where: { entityId: { in: ids } } })
    await db.payment.deleteMany({ where: { bookingId: { in: bookings.map((b) => b.id) } } })
    await db.booking.deleteMany({ where: { userId: { in: userIds } } })
    await db.user.deleteMany({ where: { id: { in: userIds } } })
  })

  it("bấm thanh toán: tạo Payment PENDING, mỗi lần thử lại một txnRef mới", async () => {
    const { userId, booking } = await pendingBooking()
    const first = await startPayment(userId, booking.code)
    const second = await startPayment(userId, booking.code)
    expect(first.txnRef).not.toBe(second.txnRef)
    expect(first.txnRef.startsWith(booking.code)).toBe(true)
    const payments = await db.payment.findMany({ where: { bookingId: booking.id } })
    expect(payments).toHaveLength(2)
    expect(payments.every((p) => p.status === "PENDING" && p.amount === 125_000)).toBe(true)
    const url = new URL(first.url)
    expect(url.searchParams.get("vnp_Amount")).toBe("12500000")
    expect(url.searchParams.get("vnp_TxnRef")).toBe(first.txnRef)
  })

  it("không cho thanh toán đơn đã hết hạn giữ chỗ hoặc đơn của người khác", async () => {
    const expired = await pendingBooking({ expiresAt: new Date(Date.now() - 1000) })
    expect(
      await startVnpayPayment({
        userId: expired.userId,
        bookingCode: expired.booking.code,
        ipAddr: "127.0.0.1",
      })
    ).toMatchObject({ ok: false, code: "expired" })

    const other = await pendingBooking()
    expect(
      await startVnpayPayment({
        userId: expired.userId,
        bookingCode: other.booking.code,
        ipAddr: "127.0.0.1",
      })
    ).toMatchObject({ ok: false, code: "not_found" })
    expect(await db.payment.count({ where: { bookingId: expired.booking.id } })).toBe(0)
  })

  it("IPN sai chữ ký, sai mã giao dịch, sai số tiền: trả đúng mã lỗi, không đổi gì", async () => {
    const { userId, booking } = await pendingBooking()
    const { txnRef } = await startPayment(userId, booking.code)

    expect(await handleVnpayIpn(ipn(txnRef, {}, "khoa-sai"))).toEqual({
      RspCode: "97",
      Message: "Invalid signature",
    })
    const tampered = { ...ipn(txnRef), vnp_Amount: "100" }
    expect((await handleVnpayIpn(tampered)).RspCode).toBe("97")
    expect((await handleVnpayIpn(ipn(txnRef, { vnp_TmnCode: "KHAC" }))).RspCode).toBe("97")
    expect(await handleVnpayIpn(ipn("KHONGTONTAI123"))).toEqual({
      RspCode: "01",
      Message: "Order not found",
    })
    expect(await handleVnpayIpn(ipn(txnRef, { vnp_Amount: "100" }))).toEqual({
      RspCode: "04",
      Message: "invalid amount",
    })

    expect((await db.payment.findUniqueOrThrow({ where: { txnRef } })).status).toBe("PENDING")
    expect((await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe(
      "PENDING_PAYMENT"
    )
  })

  it("IPN thành công: Payment SUCCESS, đơn CONFIRMED; nhận trùng trả 02 và không lỗi", async () => {
    const { userId, booking } = await pendingBooking()
    const { txnRef } = await startPayment(userId, booking.code)
    const params = ipn(txnRef)

    expect(await handleVnpayIpn(params)).toEqual({ RspCode: "00", Message: "Confirm Success" })
    const payment = await db.payment.findUniqueOrThrow({ where: { txnRef } })
    expect(payment).toMatchObject({ status: "SUCCESS", providerTxnNo: "14000000" })
    expect(payment.paidAt).toBeInstanceOf(Date)
    const confirmed = await db.booking.findUniqueOrThrow({ where: { id: booking.id } })
    expect(confirmed).toMatchObject({ status: "CONFIRMED", expiresAt: null })
    expect(
      await db.auditLog.count({ where: { entityId: booking.id, action: "booking.confirm" } })
    ).toBe(1)

    // VNPay gửi lại IPN (kể cả nhiều cái cùng lúc).
    const again = await Promise.all([handleVnpayIpn(params), handleVnpayIpn(params)])
    expect(again.every((r) => r.RspCode === "02")).toBe(true)
    expect(
      await db.auditLog.count({ where: { entityId: booking.id, action: "booking.confirm" } })
    ).toBe(1)
  })

  it("IPN đến đồng thời lần đầu: chỉ một cái xử lý, cái còn lại trả 02", async () => {
    const { userId, booking } = await pendingBooking()
    const { txnRef } = await startPayment(userId, booking.code)
    const results = await Promise.all([handleVnpayIpn(ipn(txnRef)), handleVnpayIpn(ipn(txnRef))])
    expect(results.map((r) => r.RspCode).sort()).toEqual(["00", "02"])
    expect(
      await db.auditLog.count({ where: { entityId: booking.id, action: "booking.confirm" } })
    ).toBe(1)
  })

  it("khách hủy giao dịch (mã 24): Payment FAILED, đơn vẫn chờ thanh toán để thử lại", async () => {
    const { userId, booking } = await pendingBooking()
    const { txnRef } = await startPayment(userId, booking.code)
    const result = await handleVnpayIpn(
      ipn(txnRef, { vnp_ResponseCode: "24", vnp_TransactionStatus: "02" })
    )
    expect(result.RspCode).toBe("00")
    expect((await db.payment.findUniqueOrThrow({ where: { txnRef } })).status).toBe("FAILED")
    expect((await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe(
      "PENDING_PAYMENT"
    )
    // Thử lại bằng giao dịch mới vẫn được.
    const retry = await startPayment(userId, booking.code)
    expect((await handleVnpayIpn(ipn(retry.txnRef))).RspCode).toBe("00")
    expect((await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe(
      "CONFIRMED"
    )
  })

  it("tiền về sau khi đơn đã EXPIRED: chuyển sang chờ hoàn tiền và ghi nhật ký", async () => {
    const { userId, booking } = await pendingBooking()
    const { txnRef } = await startPayment(userId, booking.code)
    // Cron chuyển đơn sang EXPIRED trước khi IPN về.
    await db.booking.update({ where: { id: booking.id }, data: { status: "EXPIRED" } })

    expect((await handleVnpayIpn(ipn(txnRef))).RspCode).toBe("00")
    const after = await db.booking.findUniqueOrThrow({ where: { id: booking.id } })
    expect(after.status).toBe("CANCELLED_REFUND_PENDING")
    expect(after.cancelledAt).toBeInstanceOf(Date)
    expect(after.refundNote).toContain(txnRef)
    expect((await db.payment.findUniqueOrThrow({ where: { txnRef } })).status).toBe("SUCCESS")
    expect(
      await db.auditLog.count({
        where: { entityId: booking.id, action: "booking.paid_after_expiry" },
      })
    ).toBe(1)
  })

  it("khách trả 2 lần cho cùng đơn: đơn giữ CONFIRMED, ghi nhật ký cần hoàn khoản thừa", async () => {
    const { userId, booking } = await pendingBooking()
    const first = await startPayment(userId, booking.code)
    const second = await startPayment(userId, booking.code)
    expect((await handleVnpayIpn(ipn(first.txnRef))).RspCode).toBe("00")
    expect((await handleVnpayIpn(ipn(second.txnRef))).RspCode).toBe("00")
    expect((await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe(
      "CONFIRMED"
    )
    expect(
      await db.auditLog.count({ where: { entityId: booking.id, action: "payment.needs_refund" } })
    ).toBe(1)
  })
})
