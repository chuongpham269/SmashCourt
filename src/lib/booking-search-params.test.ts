import { describe, expect, it } from "vitest"

import { applyFilters, buildAvailabilityGrid, DEFAULT_FILTERS, isSelectable } from "./availability"
import {
  bookingSearchUrl,
  confirmBookingUrl,
  parseBookingSearchParams,
  parseTimeParam,
} from "./booking-search-params"
import { vnDateTime } from "./time"

const NOW = vnDateTime("2027-01-04", 8 * 60)
const COURT = "01a25fb6-6ebb-720d-9355-af914d185723"

describe("parseTimeParam", () => {
  it("nhận giờ theo bước 30 phút trong giờ mở cửa", () => {
    expect(parseTimeParam("07:00")).toBe(420)
    expect(parseTimeParam("18:30")).toBe(1110)
    expect(parseTimeParam("22:00")).toBe(1320)
  })

  it("bỏ qua giờ sai", () => {
    for (const bad of ["6:30", "22:30", "18:15", "abc", "", undefined]) {
      expect(parseTimeParam(bad)).toBeNull()
    }
  })
})

describe("parseBookingSearchParams", () => {
  it("mặc định: hôm nay, cả ngày, không giới hạn giá, chưa chọn gì", () => {
    expect(parseBookingSearchParams({}, NOW)).toEqual({
      sport: null,
      date: "2027-01-04",
      filters: DEFAULT_FILTERS,
      courtId: null,
      start: null,
      end: null,
    })
  })

  it("đọc đủ tham số", () => {
    const state = parseBookingSearchParams(
      {
        mon: "tennis",
        ngay: "2027-01-06",
        tu: "17:00",
        den: "21:00",
        giatu: "100000",
        giaden: "300000",
        san: COURT,
        bd: "18:00",
        kt: "19:30",
      },
      NOW
    )
    expect(state).toEqual({
      sport: "tennis",
      date: "2027-01-06",
      filters: { fromMinute: 1020, toMinute: 1260, priceMin: 100_000, priceMax: 300_000 },
      courtId: COURT,
      start: 1080,
      end: 1170,
    })
  })

  it("giá trị sai thì dùng mặc định", () => {
    const state = parseBookingSearchParams(
      { mon: "bong-da", ngay: "2027-02-30", tu: "20:00", den: "18:00", giatu: "-5", san: "x" },
      NOW
    )
    expect(state.sport).toBeNull()
    expect(state.date).toBe("2027-01-04")
    expect(state.filters).toEqual(DEFAULT_FILTERS)
    expect(state.courtId).toBeNull()
  })

  it("ngày ngoài khoảng cho phép thì về hôm nay; giá đảo ngược thì đổi chỗ", () => {
    const state = parseBookingSearchParams(
      { ngay: "2027-01-20", giatu: "300000", giaden: "100000" },
      NOW
    )
    expect(state.date).toBe("2027-01-04")
    expect(state.filters).toMatchObject({ priceMin: 100_000, priceMax: 300_000 })
  })

  it("chỉ giữ giờ đã chọn khi có đủ sân, giờ bắt đầu và giờ kết thúc hợp lệ", () => {
    expect(parseBookingSearchParams({ san: COURT, bd: "18:00" }, NOW).start).toBeNull()
    expect(parseBookingSearchParams({ san: COURT, bd: "19:00", kt: "18:00" }, NOW).end).toBeNull()
    expect(parseBookingSearchParams({ san: COURT }, NOW).courtId).toBe(COURT)
  })
})

describe("bookingSearchUrl / confirmBookingUrl", () => {
  it("chỉ ghi tham số khác mặc định, đọc lại ra đúng trạng thái", () => {
    const state = parseBookingSearchParams(
      { mon: "tennis", ngay: "2027-01-06", tu: "17:00", san: COURT, bd: "18:00", kt: "19:30" },
      NOW
    )
    const url = bookingSearchUrl({ ...state, sport: "tennis" }, "2027-01-04")
    expect(url).toBe(
      `/dat-san?mon=tennis&ngay=2027-01-06&tu=17%3A00&san=${COURT}&bd=18%3A00&kt=19%3A30`
    )
    const back = parseBookingSearchParams(
      Object.fromEntries(new URL(url, "http://x").searchParams),
      NOW
    )
    expect(back).toEqual(state)
  })

  it("hôm nay thì không ghi ngày", () => {
    const state = parseBookingSearchParams({}, NOW)
    expect(bookingSearchUrl({ ...state, sport: "cau-long" }, "2027-01-04")).toBe(
      "/dat-san?mon=cau-long"
    )
  })

  it("link xác nhận luôn có đủ sân, ngày, giờ", () => {
    expect(confirmBookingUrl({ courtId: COURT, date: "2027-01-06", start: 1080, end: 1170 })).toBe(
      `/dat-san/xac-nhan?san=${COURT}&ngay=2027-01-06&bd=18%3A00&kt=19%3A30`
    )
  })
})

describe("applyFilters", () => {
  const grid = buildAvailabilityGrid({
    date: "2027-01-05",
    now: NOW,
    courts: [{ id: "a", name: "Sân 1", sport: "BADMINTON" }],
    bookings: [],
    blocks: [],
    rules: [
      {
        sport: "BADMINTON",
        courtId: null,
        dayType: "WEEKDAY",
        startMinute: 420,
        endMinute: 1020,
        pricePerHour: 80_000,
      },
      {
        sport: "BADMINTON",
        courtId: null,
        dayType: "WEEKDAY",
        startMinute: 1020,
        endMinute: 1320,
        pricePerHour: 120_000,
      },
    ],
    holidayDateKeys: [],
  })
  const cell = (g: typeof grid, minute: number) =>
    g.courts[0].cells.find((c) => c.start === minute)!

  it("ô ngoài khoảng giờ không chọn được", () => {
    const g = applyFilters(grid, { ...DEFAULT_FILTERS, fromMinute: 1020, toMinute: 1200 })
    expect(isSelectable(cell(g, 990))).toBe(false)
    expect(isSelectable(cell(g, 1020))).toBe(true)
    expect(isSelectable(cell(g, 1170))).toBe(true)
    expect(isSelectable(cell(g, 1200))).toBe(false)
  })

  it("ô ngoài khoảng giá không chọn được", () => {
    const g = applyFilters(grid, { ...DEFAULT_FILTERS, priceMax: 100_000 })
    expect(isSelectable(cell(g, 420))).toBe(true)
    expect(isSelectable(cell(g, 1020))).toBe(false)
    const g2 = applyFilters(grid, { ...DEFAULT_FILTERS, priceMin: 100_000 })
    expect(isSelectable(cell(g2, 420))).toBe(false)
  })

  it("không lọc thì giữ nguyên", () => {
    expect(applyFilters(grid, DEFAULT_FILTERS).courts[0].cells.every(isSelectable)).toBe(true)
  })
})
