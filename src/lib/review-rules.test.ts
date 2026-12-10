import { describe, expect, it } from "vitest"

import { ratingDistribution, reviewEligibility } from "./review-rules"
import { reviewSchema } from "./validations/review"

const now = new Date("2026-12-10T12:00:00Z")
const ended = new Date("2026-12-10T11:00:00Z")
const later = new Date("2026-12-10T13:00:00Z")

describe("reviewEligibility", () => {
  it("đơn đã xác nhận, đã chơi xong, chưa đánh giá: được đánh giá", () => {
    expect(reviewEligibility({ status: "CONFIRMED", endAt: ended, hasReview: false }, now)).toEqual(
      { ok: true }
    )
    // Đúng lúc kết thúc cũng tính là đã chơi xong.
    expect(reviewEligibility({ status: "CONFIRMED", endAt: now, hasReview: false }, now).ok).toBe(
      true
    )
  })

  it("chưa chơi xong, chưa thanh toán/đã hủy, đã đánh giá: bị chặn", () => {
    expect(
      reviewEligibility({ status: "CONFIRMED", endAt: later, hasReview: false }, now)
    ).toMatchObject({ code: "not_finished" })
    for (const status of ["PENDING_PAYMENT", "CANCELLED_REFUND_PENDING", "REFUNDED"] as const) {
      expect(reviewEligibility({ status, endAt: ended, hasReview: false }, now)).toMatchObject({
        code: "not_confirmed",
      })
    }
    expect(
      reviewEligibility({ status: "CONFIRMED", endAt: ended, hasReview: true }, now)
    ).toMatchObject({ code: "already_reviewed" })
  })
})

describe("ratingDistribution", () => {
  it("đếm theo 5→1 sao và tính phần trăm", () => {
    expect(ratingDistribution({ 5: 3, 4: 1 })).toEqual([
      { star: 5, count: 3, percent: 75 },
      { star: 4, count: 1, percent: 25 },
      { star: 3, count: 0, percent: 0 },
      { star: 2, count: 0, percent: 0 },
      { star: 1, count: 0, percent: 0 },
    ])
    expect(ratingDistribution({}).every((r) => r.percent === 0)).toBe(true)
  })
})

describe("reviewSchema", () => {
  it("số sao 1–5, bình luận được cắt khoảng trắng và tối đa 1000 ký tự", () => {
    expect(reviewSchema.parse({ bookingCode: "SCAB12CD", rating: "4" })).toEqual({
      bookingCode: "SCAB12CD",
      rating: 4,
      comment: "",
    })
    expect(reviewSchema.parse({ bookingCode: "X", rating: 5, comment: "  Tốt  " }).comment).toBe(
      "Tốt"
    )
    for (const rating of [0, 6, 3.5, "abc"]) {
      expect(reviewSchema.safeParse({ bookingCode: "X", rating }).success).toBe(false)
    }
    expect(
      reviewSchema.safeParse({ bookingCode: "X", rating: 5, comment: "a".repeat(1001) }).success
    ).toBe(false)
  })
})
