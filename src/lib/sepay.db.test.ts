// @vitest-environment node
//
// Test tích hợp webhook SePay trên database thật: đủ tiền thì xác nhận đơn, gửi trùng không ghi hai
// lần, chuyển thiếu không xác nhận, tiền về sau khi hết hạn thì chờ hoàn, không khớp đơn thì ghi
// nhật ký. Dùng sân ẩn và khách tạm, xóa sạch sau khi chạy. Tự bỏ qua khi chưa có DATABASE_URL.
import { randomInt, randomUUID } from "node:crypto"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { generateBookingCode } from "./booking-code"
import { addDaysToDateKey, toVnDateKey, vnDateTime } from "./time"

vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }))

const hasDb = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDb)("webhook SePay (cần DATABASE_URL)", { timeout: 60_000 }, async () => {
  const { db } = await import("@/lib/db")
  const { handleSepayTransaction } = await import("./sepay")

  const tag = randomUUID().slice(0, 8)
  let userId: string
  let courtId: string
  const txnIds: number[] = []
  const tomorrow = addDaysToDateKey(toVnDateKey(new Date()), 1)
  let slot = 7 * 60

  async function pendingBooking(opts: { expired?: boolean } = {}) {
    const startAt = vnDateTime(tomorrow, slot)
    slot += 60
    return db.booking.create({
      data: {
        code: generateBookingCode(),
        userId,
        courtId,
        startAt,
        endAt: new Date(startAt.getTime() + 60 * 60_000),
        totalPrice: 240_000,
        status: opts.expired ? "EXPIRED" : "PENDING_PAYMENT",
        expiresAt: opts.expired ? null : new Date(Date.now() + 10 * 60_000),
        createdById: userId,
      },
    })
  }

  function txn(content: string, amount = 240_000) {
    const id = 900_000_000 + randomInt(90_000_000)
    txnIds.push(id)
    const raw = {
      id,
      gateway: "MBBank",
      transactionDate: "2026-12-11 10:00:00",
      accountNumber: "0123456789",
      subAccount: "",
      code: null,
      content,
      transferType: "in" as const,
      description: "",
      transferAmount: amount,
      accumulated: 0,
      referenceCode: `FT${id}`,
    }
    return { parsed: { ...raw, code: null }, raw }
  }

  beforeAll(async () => {
    const user = await db.user.create({
      data: {
        name: "Khách Test SePay",
        email: `sepay-test-${tag}@example.com`,
        passwordHash: "x",
        emailVerified: new Date(),
      },
    })
    userId = user.id
    const court = await db.court.create({
      data: {
        name: `Test SePay ${tag}`,
        sport: "PICKLEBALL",
        surface: "Test",
        indoor: true,
        isActive: false,
        sortOrder: 999,
      },
    })
    courtId = court.id
  })

  afterAll(async () => {
    const bookings = await db.booking.findMany({
      where: { courtId },
      select: { id: true, code: true },
    })
    const ids = bookings.map((b) => b.id)
    const payments = await db.payment.findMany({
      where: { bookingId: { in: ids } },
      select: { id: true },
    })
    await db.auditLog.deleteMany({
      where: {
        OR: [
          { entityId: { in: [...ids, ...payments.map((p) => p.id)] } },
          { entityType: "sepay_transaction", entityId: { in: txnIds.map(String) } },
        ],
      },
    })
    // Thông báo gửi cho admin về các đơn test (của khách test bị xóa theo user).
    if (bookings.length > 0) {
      await db.notification.deleteMany({
        where: { OR: bookings.map((b) => ({ link: { contains: b.code } })) },
      })
    }
    await db.payment.deleteMany({ where: { bookingId: { in: ids } } })
    await db.booking.deleteMany({ where: { courtId } })
    await db.court.delete({ where: { id: courtId } })
    await db.user.delete({ where: { id: userId } })
  })

  it("đủ tiền: xác nhận đơn; gửi lại cùng giao dịch thì bỏ qua", async () => {
    const booking = await pendingBooking()
    const { parsed, raw } = txn(`MBVCB.1234.${booking.code.toLowerCase()}.CT tu 0987`)
    expect(await handleSepayTransaction(parsed, raw)).toBe("confirmed")
    const after = await db.booking.findUniqueOrThrow({ where: { id: booking.id } })
    expect(after.status).toBe("CONFIRMED")
    expect(after.expiresAt).toBeNull()
    const payments = await db.payment.findMany({ where: { bookingId: booking.id } })
    expect(payments).toHaveLength(1)
    expect(payments[0]).toMatchObject({ provider: "SEPAY", status: "SUCCESS", amount: 240_000 })

    expect(await handleSepayTransaction(parsed, raw)).toBe("duplicate")
    expect(await db.payment.count({ where: { bookingId: booking.id } })).toBe(1)

    // Khách chuyển thêm lần nữa (giao dịch khác): giữ đơn, báo admin hoàn khoản thừa.
    const second = txn(booking.code)
    expect(await handleSepayTransaction(second.parsed, second.raw)).toBe("overpaid_duplicate")
    const logs = await db.auditLog.findMany({ where: { entityId: booking.id } })
    expect(logs.map((l) => l.action)).toEqual(
      expect.arrayContaining(["booking.confirm", "payment.needs_refund"])
    )
  })

  it("hai lần gửi đến cùng lúc chỉ ghi một giao dịch", async () => {
    const booking = await pendingBooking()
    const { parsed, raw } = txn(booking.code)
    const results = await Promise.all([
      handleSepayTransaction(parsed, raw),
      handleSepayTransaction(parsed, raw),
    ])
    expect(results.sort()).toEqual(["confirmed", "duplicate"])
    expect(await db.payment.count({ where: { bookingId: booking.id } })).toBe(1)
  })

  it("chuyển thiếu: không xác nhận, báo admin hoàn", async () => {
    const booking = await pendingBooking()
    const { parsed, raw } = txn(booking.code, 200_000)
    expect(await handleSepayTransaction(parsed, raw)).toBe("underpaid")
    expect((await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe(
      "PENDING_PAYMENT"
    )
    const logs = await db.auditLog.findMany({ where: { entityId: booking.id } })
    expect(logs.map((l) => l.action)).toContain("payment.needs_refund")
  })

  it("tiền về sau khi đơn hết hạn: chuyển sang chờ hoàn tiền", async () => {
    const booking = await pendingBooking({ expired: true })
    const { parsed, raw } = txn(booking.code)
    expect(await handleSepayTransaction(parsed, raw)).toBe("late")
    const after = await db.booking.findUniqueOrThrow({ where: { id: booking.id } })
    expect(after.status).toBe("CANCELLED_REFUND_PENDING")
    expect(after.refundNote).toContain(`SEPAY-${parsed.id}`)
  })

  it("không tìm thấy mã đơn: ghi nhật ký một lần để đối soát", async () => {
    const { parsed, raw } = txn("chuyen tien dat san")
    expect(await handleSepayTransaction(parsed, raw)).toBe("unmatched")
    expect(await handleSepayTransaction(parsed, raw)).toBe("unmatched")
    expect(
      await db.auditLog.count({
        where: { entityType: "sepay_transaction", entityId: String(parsed.id) },
      })
    ).toBe(1)
  })

  it("tiền ra thì bỏ qua", async () => {
    const { parsed, raw } = txn("SC7KQ2M9")
    expect(await handleSepayTransaction({ ...parsed, transferType: "out" }, raw)).toBe(
      "ignored_outgoing"
    )
  })
})
