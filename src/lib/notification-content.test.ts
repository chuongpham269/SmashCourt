import { describe, expect, it } from "vitest"

import {
  adminMessage,
  type BookingInfo,
  customerMessage,
  describeBooking,
  type NotifyEvent,
} from "./notification-content"
import { formatRelativeVi } from "./relative-time"
import { vnDateTime } from "./time"

const booking: BookingInfo = {
  code: "SCAB12CD",
  courtName: "Sân 2",
  sportName: "Cầu lông",
  startAt: vnDateTime("2026-12-11", 18 * 60),
  endAt: vnDateTime("2026-12-11", 19 * 60 + 30),
  totalPrice: 180_000,
}
const id = "b1"

describe("describeBooking", () => {
  it("ghi sân, môn, giờ và ngày theo giờ Việt Nam", () => {
    expect(describeBooking(booking)).toBe("Sân 2 · Cầu lông, 18:00–19:30 Thứ sáu 11/12/2026")
  })
})

describe("customerMessage", () => {
  const cases: [NotifyEvent, string][] = [
    [{ kind: "booking.confirmed", bookingId: id }, "BOOKING_CONFIRMED"],
    [{ kind: "payment.failed", bookingId: id }, "PAYMENT_FAILED"],
    [{ kind: "booking.expired", bookingId: id }, "BOOKING_EXPIRED"],
    [{ kind: "booking.cancelled", bookingId: id, by: "customer" }, "BOOKING_CANCELLED"],
    [{ kind: "booking.refunded", bookingId: id }, "BOOKING_REFUNDED"],
  ]
  it.each(cases)("%o → %s, có mã đơn và link tới đơn", (event, type) => {
    const m = customerMessage(event, booking)
    expect(m?.type).toBe(type)
    expect(`${m?.title} ${m?.body}`).toContain("SCAB12CD")
    expect(m?.link).toBe("/tai-khoan/don-dat/SCAB12CD")
  })

  it("lý do thất bại của VNPay được đưa vào nội dung", () => {
    const m = customerMessage(
      { kind: "payment.failed", bookingId: id, reason: "Khách hàng hủy giao dịch." },
      booking
    )
    expect(m?.body).toContain("Khách hàng hủy giao dịch.")
  })

  it("khoản trả thừa chỉ báo admin", () => {
    expect(
      customerMessage({ kind: "payment.needs_refund", bookingId: id, amount: 1 }, booking)
    ).toBeNull()
  })
})

describe("adminMessage", () => {
  it("đơn mới đã thanh toán và yêu cầu hoàn tiền được báo admin", () => {
    expect(adminMessage({ kind: "booking.confirmed", bookingId: id }, booking)?.type).toBe(
      "ADMIN_NEW_BOOKING"
    )
    for (const event of [
      { kind: "booking.cancelled", bookingId: id, by: "customer" },
      { kind: "booking.cancelled", bookingId: id, by: "late_payment" },
      { kind: "payment.needs_refund", bookingId: id, amount: 180_000 },
    ] as NotifyEvent[]) {
      const m = adminMessage(event, booking)
      expect(m?.type).toBe("ADMIN_REFUND_REQUEST")
      expect(m?.link).toBe("/admin/don-dat?ma=SCAB12CD")
    }
  })

  it("thanh toán lỗi, hết hạn, đã hoàn tiền: không báo admin", () => {
    for (const event of [
      { kind: "payment.failed", bookingId: id },
      { kind: "booking.expired", bookingId: id },
      { kind: "booking.refunded", bookingId: id },
    ] as NotifyEvent[]) {
      expect(adminMessage(event, booking)).toBeNull()
    }
  })
})

describe("formatRelativeVi", () => {
  const now = vnDateTime("2026-12-10", 12 * 60)
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000)
  it("hiển thị thời gian tương đối", () => {
    expect(formatRelativeVi(ago(0), now)).toBe("Vừa xong")
    expect(formatRelativeVi(ago(5), now)).toBe("5 phút trước")
    expect(formatRelativeVi(ago(180), now)).toBe("3 giờ trước")
    expect(formatRelativeVi(ago(2 * 24 * 60), now)).toBe("2 ngày trước")
    expect(formatRelativeVi(ago(10 * 24 * 60), now)).toBe("12:00 30/11/2026")
  })
})
