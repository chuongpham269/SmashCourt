import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { canCancelAt, cancelDeadline, checkBookingTime } from "./booking-validation"
import { vnDateTime } from "./time"

const H = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number)
  return h * 60 + m
}
const at = (date: string, hhmm: string) => vnDateTime(date, H(hhmm))

// "Bây giờ": 08:10 thứ hai 04/01/2027 giờ Việt Nam.
const NOW = at("2027-01-04", "08:10")

describe("checkBookingTime", () => {
  it("lượt hợp lệ", () => {
    expect(checkBookingTime(at("2027-01-04", "18:00"), at("2027-01-04", "19:30"), NOW)).toBeNull()
    // Sát giới hạn: còn đúng 1 giờ 20 phút, kết thúc đúng 22:00, ngày +7.
    expect(checkBookingTime(at("2027-01-04", "09:30"), at("2027-01-04", "10:00"), NOW)).toBeNull()
    expect(checkBookingTime(at("2027-01-05", "21:00"), at("2027-01-05", "22:00"), NOW)).toBeNull()
    expect(checkBookingTime(at("2027-01-11", "21:30"), at("2027-01-11", "22:00"), NOW)).toBeNull()
  })

  it("thời gian sai", () => {
    expect(checkBookingTime(new Date(NaN), at("2027-01-05", "10:00"), NOW)).toBe("invalid_time")
    expect(checkBookingTime(at("2027-01-05", "10:00"), at("2027-01-05", "10:00"), NOW)).toBe(
      "invalid_time"
    )
  })

  it("không theo bước 30 phút", () => {
    const start = new Date(at("2027-01-05", "10:00").getTime() + 15 * 60_000)
    expect(checkBookingTime(start, at("2027-01-05", "11:00"), NOW)).toBe("slot_alignment")
  })

  it("thời lượng quá 2 giờ", () => {
    expect(checkBookingTime(at("2027-01-05", "10:00"), at("2027-01-05", "12:30"), NOW)).toBe(
      "duration"
    )
  })

  it("ngoài giờ mở cửa", () => {
    expect(checkBookingTime(at("2027-01-05", "06:30"), at("2027-01-05", "07:30"), NOW)).toBe(
      "opening_hours"
    )
    expect(checkBookingTime(at("2027-01-05", "21:30"), at("2027-01-05", "22:30"), NOW)).toBe(
      "opening_hours"
    )
  })

  it("quá 7 ngày", () => {
    expect(checkBookingTime(at("2027-01-12", "08:00"), at("2027-01-12", "09:00"), NOW)).toBe(
      "too_far_ahead"
    )
  })

  it("còn dưới 1 giờ hoặc đã qua", () => {
    expect(checkBookingTime(at("2027-01-04", "09:00"), at("2027-01-04", "10:00"), NOW)).toBe(
      "too_soon"
    )
    expect(checkBookingTime(at("2027-01-03", "18:00"), at("2027-01-03", "19:00"), NOW)).toBe(
      "too_soon"
    )
  })
})

describe("checkBookingTime khi máy chủ ở múi giờ khác", () => {
  const original = process.env.TZ
  beforeAll(() => {
    process.env.TZ = "America/Los_Angeles"
  })
  afterAll(() => {
    process.env.TZ = original
  })

  it("vẫn tính giờ mở cửa theo giờ Việt Nam", () => {
    expect(checkBookingTime(at("2027-01-05", "07:00"), at("2027-01-05", "08:00"), NOW)).toBeNull()
    expect(checkBookingTime(at("2027-01-05", "06:30"), at("2027-01-05", "07:30"), NOW)).toBe(
      "opening_hours"
    )
  })
})

describe("chính sách hủy", () => {
  const start = at("2027-01-06", "18:00")

  it("hạn hủy là 24 giờ trước giờ bắt đầu", () => {
    expect(cancelDeadline(start)).toEqual(at("2027-01-05", "18:00"))
    expect(canCancelAt(start, at("2027-01-05", "18:00"))).toBe(true)
    expect(canCancelAt(start, at("2027-01-05", "18:30"))).toBe(false)
  })
})
