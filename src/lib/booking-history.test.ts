import { describe, expect, it } from "vitest"

import {
  bookingTabOf,
  buildTimeline,
  canCustomerCancel,
  parseBookingTab,
  parsePage,
} from "./booking-history"
import { vnDateTime } from "./time"

const NOW = vnDateTime("2027-01-04", 12 * 60)
const at = (date: string, minute: number) => vnDateTime(date, minute)

describe("bookingTabOf", () => {
  const future = at("2027-01-06", 18 * 60)
  const past = at("2027-01-03", 18 * 60)

  it("đơn đã xác nhận: sắp tới nếu chưa kết thúc, đã qua nếu đã kết thúc", () => {
    expect(bookingTabOf({ status: "CONFIRMED", endAt: future, expiresAt: null }, NOW)).toBe(
      "sap-toi"
    )
    expect(bookingTabOf({ status: "CONFIRMED", endAt: past, expiresAt: null }, NOW)).toBe("da-qua")
  })

  it("đơn đang giữ chỗ: còn hạn là sắp tới, quá hạn là đã hủy", () => {
    const pending = { status: "PENDING_PAYMENT" as const, endAt: future }
    expect(bookingTabOf({ ...pending, expiresAt: at("2027-01-04", 12 * 60 + 10) }, NOW)).toBe(
      "sap-toi"
    )
    expect(bookingTabOf({ ...pending, expiresAt: at("2027-01-04", 11 * 60) }, NOW)).toBe("da-huy")
  })

  it("hết hạn, thanh toán lỗi, đã hủy, đã hoàn tiền: tab đã hủy", () => {
    for (const status of [
      "EXPIRED",
      "PAYMENT_FAILED",
      "CANCELLED_REFUND_PENDING",
      "REFUNDED",
      "CANCELLED_BY_ADMIN",
    ] as const) {
      expect(bookingTabOf({ status, endAt: future, expiresAt: null }, NOW)).toBe("da-huy")
    }
  })
})

describe("canCustomerCancel", () => {
  const start = at("2027-01-06", 18 * 60)

  it("đúng 24 giờ trước giờ chơi: được hủy; 23 giờ 59 phút: không", () => {
    expect(
      canCustomerCancel({ status: "CONFIRMED", startAt: start }, at("2027-01-05", 18 * 60))
    ).toBe(true)
    expect(
      canCustomerCancel({ status: "CONFIRMED", startAt: start }, at("2027-01-05", 18 * 60 + 1))
    ).toBe(false)
  })

  it("chỉ đơn đã thanh toán mới hủy được", () => {
    expect(canCustomerCancel({ status: "PENDING_PAYMENT", startAt: start }, NOW)).toBe(false)
    expect(canCustomerCancel({ status: "CANCELLED_REFUND_PENDING", startAt: start }, NOW)).toBe(
      false
    )
  })
})

describe("tham số URL", () => {
  it("tab và trang sai thì về mặc định", () => {
    expect(parseBookingTab("da-qua")).toBe("da-qua")
    expect(parseBookingTab("abc")).toBe("sap-toi")
    expect(parseBookingTab(undefined)).toBe("sap-toi")
    expect(parsePage("3")).toBe(3)
    expect(parsePage("0")).toBe(1)
    expect(parsePage("-2")).toBe(1)
    expect(parsePage("x")).toBe(1)
  })
})

describe("buildTimeline", () => {
  const t = (minute: number) => at("2027-01-04", minute)

  it("sắp xếp theo thời gian, dịch sang tiếng Việt, bỏ thao tác nội bộ", () => {
    const timeline = buildTimeline(
      [
        {
          action: "booking.confirm",
          entityType: "booking",
          createdAt: t(605),
          actorId: null,
          after: {},
        },
        {
          action: "booking.create",
          entityType: "booking",
          createdAt: t(600),
          actorId: "me",
          after: { totalPrice: 250_000 },
        },
        {
          action: "payment.success",
          entityType: "payment",
          createdAt: t(604),
          actorId: null,
          after: {},
        },
        {
          action: "user.update_profile",
          entityType: "user",
          createdAt: t(606),
          actorId: "me",
          after: {},
        },
        {
          action: "booking.cancel",
          entityType: "booking",
          createdAt: t(700),
          actorId: "me",
          after: {},
        },
      ],
      "me"
    )
    expect(timeline.map((e) => e.label)).toEqual([
      "Đặt sân, đang giữ chỗ chờ thanh toán",
      "Thanh toán VNPay thành công",
      "Đơn đã được xác nhận",
      "Bạn đã hủy đơn, chờ sân hoàn tiền",
    ])
    expect(timeline[0].detail).toMatch(/250\.000/)
  })
})
