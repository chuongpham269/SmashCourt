import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  addDaysToDateKey,
  dayOfWeekOfDateKey,
  diffDateKeys,
  formatMinuteOfDay,
  formatVnDate,
  formatVnTime,
  isValidDateKey,
  parseDateKey,
  toVnDateKey,
  toVnMinuteOfDay,
  vnDateTime,
  vnDayOfWeek,
  vnStartOfDay,
  vnWeekdayName,
} from "./time"

// Chạy toàn bộ test với múi giờ máy khác Việt Nam để chứng minh kết quả không phụ thuộc máy chủ.
const originalTz = process.env.TZ
beforeAll(() => {
  process.env.TZ = "America/New_York"
})
afterAll(() => {
  process.env.TZ = originalTz
})

describe("vnDateTime", () => {
  it("07:00 giờ Việt Nam = 00:00 UTC cùng ngày", () => {
    expect(vnDateTime("2027-01-04", 7 * 60).toISOString()).toBe("2027-01-04T00:00:00.000Z")
  })

  it("06:00 giờ Việt Nam = 23:00 UTC ngày hôm trước", () => {
    expect(vnDateTime("2027-01-04", 6 * 60).toISOString()).toBe("2027-01-03T23:00:00.000Z")
  })

  it("22:00 giờ Việt Nam = 15:00 UTC", () => {
    expect(vnDateTime("2027-01-04", 22 * 60).toISOString()).toBe("2027-01-04T15:00:00.000Z")
  })

  it("vnStartOfDay là 00:00 giờ Việt Nam", () => {
    expect(vnStartOfDay("2027-01-01").toISOString()).toBe("2026-12-31T17:00:00.000Z")
  })
})

describe("chuyển thời điểm UTC sang giờ Việt Nam", () => {
  it("23:30 UTC đã là ngày hôm sau ở Việt Nam", () => {
    const d = new Date("2026-12-31T23:30:00Z")
    expect(toVnDateKey(d)).toBe("2027-01-01")
    expect(toVnMinuteOfDay(d)).toBe(6 * 60 + 30)
    expect(formatVnTime(d)).toBe("06:30")
    expect(formatVnDate(d)).toBe("01/01/2027")
  })

  it("đi vòng: vnDateTime rồi đọc lại cho đúng ngày và phút", () => {
    const d = vnDateTime("2027-03-15", 17 * 60 + 30)
    expect(toVnDateKey(d)).toBe("2027-03-15")
    expect(toVnMinuteOfDay(d)).toBe(17 * 60 + 30)
  })

  it("thứ trong tuần theo giờ Việt Nam", () => {
    // 2027-01-03 là Chủ nhật; 18:00 UTC ngày đó đã là 01:00 Thứ hai ở Việt Nam.
    expect(vnDayOfWeek(new Date("2027-01-03T18:00:00Z"))).toBe(1)
    expect(dayOfWeekOfDateKey("2027-01-03")).toBe(0)
    expect(vnWeekdayName(dayOfWeekOfDateKey("2027-01-09"))).toBe("Thứ bảy")
  })
})

describe("chuỗi ngày YYYY-MM-DD", () => {
  it("cộng ngày qua cuối tháng, cuối năm, năm nhuận", () => {
    expect(addDaysToDateKey("2026-12-30", 3)).toBe("2027-01-02")
    expect(addDaysToDateKey("2028-02-28", 1)).toBe("2028-02-29")
    expect(addDaysToDateKey("2027-03-01", -1)).toBe("2027-02-28")
  })

  it("đếm số ngày giữa hai ngày", () => {
    expect(diffDateKeys("2027-01-01", "2027-01-08")).toBe(7)
    expect(diffDateKeys("2027-01-08", "2027-01-01")).toBe(-7)
  })

  it("từ chối ngày sai định dạng hoặc không tồn tại", () => {
    expect(isValidDateKey("2027-02-28")).toBe(true)
    expect(isValidDateKey("2027-02-30")).toBe(false)
    expect(isValidDateKey("2027-2-3")).toBe(false)
    expect(() => parseDateKey("abc")).toThrow()
  })
})

describe("formatMinuteOfDay", () => {
  it("định dạng HH:mm", () => {
    expect(formatMinuteOfDay(420)).toBe("07:00")
    expect(formatMinuteOfDay(1290)).toBe("21:30")
    expect(formatMinuteOfDay(1440)).toBe("24:00")
  })
})
