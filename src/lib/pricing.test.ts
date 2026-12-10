import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { dayTypeOf, type PriceRuleRow, PricingError, quoteByMinutes, quotePrice } from "./pricing"
import { vnDateTime } from "./time"

// Lịch tham chiếu: 2027-01-04 là Thứ hai, 2027-01-09 Thứ bảy, 2027-01-10 Chủ nhật,
// 2027-01-01 (Thứ sáu) và 2027-05-01 (Thứ bảy) là ngày lễ.
const MONDAY = "2027-01-04"
const SATURDAY = "2027-01-09"
const SUNDAY = "2027-01-10"
const NEW_YEAR = "2027-01-01"
const LABOUR_DAY = "2027-05-01"
const HOLIDAYS = [NEW_YEAR, LABOUR_DAY]

const H = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number)
  return h * 60 + m
}

const rule = (
  dayType: PriceRuleRow["dayType"],
  from: string,
  to: string,
  pricePerHour: number,
  extra: Partial<PriceRuleRow> = {}
): PriceRuleRow => ({
  sport: "BADMINTON",
  courtId: null,
  dayType,
  startMinute: H(from),
  endMinute: H(to),
  pricePerHour,
  ...extra,
})

// Giống bảng giá cầu lông trong seed.
const RULES: PriceRuleRow[] = [
  rule("WEEKDAY", "07:00", "17:00", 80_000),
  rule("WEEKDAY", "17:00", "22:00", 120_000),
  rule("WEEKEND", "07:00", "17:00", 100_000),
  rule("WEEKEND", "17:00", "22:00", 140_000),
  rule("HOLIDAY", "07:00", "22:00", 160_000),
  // Sân VIP có giá riêng cho giờ cao điểm ngày thường.
  rule("WEEKDAY", "17:00", "22:00", 150_000, { courtId: "vip" }),
  // Giá của môn khác không được lẫn vào.
  rule("WEEKDAY", "07:00", "22:00", 999_000, { sport: "TENNIS" }),
]

const court = { id: "san-1", sport: "BADMINTON", name: "Sân 1" }
const vip = { id: "vip", sport: "BADMINTON", name: "Sân VIP" }

function quote(dateKey: string, from: string, to: string, c = court, rules = RULES) {
  return quoteByMinutes({
    court: c,
    dateKey,
    startMinute: H(from),
    endMinute: H(to),
    rules,
    holidayDateKeys: HOLIDAYS,
  })
}

describe("dayTypeOf", () => {
  it("phân loại ngày thường, cuối tuần, ngày lễ", () => {
    expect(dayTypeOf(MONDAY, HOLIDAYS)).toBe("WEEKDAY")
    expect(dayTypeOf(SATURDAY, HOLIDAYS)).toBe("WEEKEND")
    expect(dayTypeOf(SUNDAY, HOLIDAYS)).toBe("WEEKEND")
    expect(dayTypeOf(NEW_YEAR, HOLIDAYS)).toBe("HOLIDAY")
  })

  it("ngày lễ rơi vào cuối tuần vẫn tính là ngày lễ", () => {
    expect(dayTypeOf(LABOUR_DAY, HOLIDAYS)).toBe("HOLIDAY")
    expect(dayTypeOf(LABOUR_DAY, [])).toBe("WEEKEND")
  })
})

describe("quoteByMinutes", () => {
  it("ngày thường, giờ thấp điểm", () => {
    const q = quote(MONDAY, "08:00", "09:30")
    expect(q.dayType).toBe("WEEKDAY")
    expect(q.total).toBe(120_000) // 1,5 giờ x 80.000
    expect(q.slots).toHaveLength(3)
    expect(q.slots.every((s) => s.price === 40_000 && s.source === "sport")).toBe(true)
  })

  it("cuối tuần (Thứ bảy và Chủ nhật) dùng giá cuối tuần", () => {
    expect(quote(SATURDAY, "18:00", "20:00").total).toBe(280_000)
    expect(quote(SUNDAY, "07:00", "07:30").total).toBe(50_000)
  })

  it("ngày lễ dùng giá ngày lễ, kể cả khi rơi vào cuối tuần", () => {
    expect(quote(NEW_YEAR, "10:00", "12:00").total).toBe(320_000)
    expect(quote(LABOUR_DAY, "18:00", "19:00").dayType).toBe("HOLIDAY")
    expect(quote(LABOUR_DAY, "18:00", "19:00").total).toBe(160_000)
  })

  it("đơn vắt qua ranh giới cao điểm: mỗi ô tính theo giá của khung giờ đó", () => {
    const q = quote(MONDAY, "16:00", "18:00")
    expect(q.slots.map((s) => s.pricePerHour)).toEqual([80_000, 80_000, 120_000, 120_000])
    expect(q.total).toBe(200_000) // 1 giờ x 80.000 + 1 giờ x 120.000
  })

  it("giá riêng của sân ưu tiên hơn giá chung, chỉ ở khung giờ có giá riêng", () => {
    const q = quote(MONDAY, "16:30", "18:00", vip)
    expect(q.slots.map((s) => [s.pricePerHour, s.source])).toEqual([
      [80_000, "sport"],
      [150_000, "court"],
      [150_000, "court"],
    ])
    expect(q.total).toBe(190_000)
    // Sân khác cùng môn không bị ảnh hưởng.
    expect(quote(MONDAY, "17:00", "18:00").total).toBe(120_000)
    // Cuối tuần sân VIP không có giá riêng nên dùng giá chung.
    expect(quote(SATURDAY, "17:00", "18:00", vip).total).toBe(140_000)
  })

  it("thiếu quy tắc giá: báo lỗi rõ ràng, chỉ ra các ô thiếu", () => {
    const noHoliday = RULES.filter((r) => r.dayType !== "HOLIDAY")
    const error = (() => {
      try {
        quote(NEW_YEAR, "09:00", "10:00", court, noHoliday)
      } catch (e) {
        return e
      }
    })() as PricingError
    expect(error).toBeInstanceOf(PricingError)
    expect(error.code).toBe("missing_rule")
    expect(error.missingMinutes).toEqual([H("09:00"), H("09:30")])
    expect(error.message).toContain("Sân 1")
    expect(error.message).toContain("09:00, 09:30")
  })

  it("ngoài giờ có giá (ví dụ 22:00) cũng là thiếu quy tắc giá", () => {
    expect(() => quote(MONDAY, "21:30", "22:30")).toThrow(/22:00/)
  })

  it("quy tắc phải phủ trọn cả ô 30 phút", () => {
    const halfCovered = [rule("WEEKDAY", "07:00", "07:15", 80_000)]
    expect(() => quote(MONDAY, "07:00", "07:30", court, halfCovered)).toThrow(PricingError)
  })

  it("từ chối khoảng thời gian sai", () => {
    expect(() => quote(MONDAY, "09:00", "09:00")).toThrow(/sau giờ bắt đầu/)
    expect(() => quote(MONDAY, "10:00", "09:00")).toThrow(PricingError)
    expect(() => quote(MONDAY, "09:15", "10:00")).toThrow(/bước 30 phút/)
  })
})

describe("quotePrice (theo thời điểm, múi giờ Việt Nam)", () => {
  const at = (dateKey: string, hhmm: string) => vnDateTime(dateKey, H(hhmm))

  // Giả lập máy chủ ở múi giờ khác (Los Angeles, UTC-8): 07:00 sáng Thứ hai ở Việt Nam
  // đang là 16:00 Chủ nhật ở đó. Nếu code dùng getDay()/getHours() theo giờ máy chủ thì sẽ sai.
  const originalTz = process.env.TZ
  beforeAll(() => {
    process.env.TZ = "America/Los_Angeles"
  })
  afterAll(() => {
    process.env.TZ = originalTz
  })

  it("máy chủ ở múi giờ khác vẫn tính theo ngày giờ Việt Nam", () => {
    const startAt = at(MONDAY, "07:00")
    expect(startAt.getDay()).toBe(0) // theo giờ máy chủ (Los Angeles) đang là Chủ nhật
    const q = quotePrice({
      court,
      startAt,
      endAt: at(MONDAY, "08:00"),
      rules: RULES,
      holidayDateKeys: HOLIDAYS,
    })
    expect(q.dayType).toBe("WEEKDAY")
    expect(q.total).toBe(80_000)
  })

  it("07:00 giờ Việt Nam = 00:00 UTC vẫn tính đúng ngày và giá buổi sáng", () => {
    const startAt = at(MONDAY, "07:00")
    expect(startAt.toISOString()).toBe("2027-01-04T00:00:00.000Z")
    const q = quotePrice({
      court,
      startAt,
      endAt: at(MONDAY, "08:00"),
      rules: RULES,
      holidayDateKeys: HOLIDAYS,
    })
    expect(q.dateKey).toBe(MONDAY)
    expect(q.startMinute).toBe(H("07:00"))
    expect(q.total).toBe(80_000)
  })

  it("Chủ nhật 07:00 giờ Việt Nam là Thứ bảy 24:00 UTC nhưng vẫn tính giá Chủ nhật", () => {
    const startAt = at(SUNDAY, "07:00")
    expect(startAt.getUTCDay()).toBe(0) // 2027-01-10T00:00Z
    const q = quotePrice({
      court,
      startAt,
      endAt: at(SUNDAY, "08:00"),
      rules: RULES,
      holidayDateKeys: HOLIDAYS,
    })
    expect(q.dayType).toBe("WEEKEND")
    expect(q.total).toBe(100_000)
  })

  it("ngày lễ được xác định theo ngày Việt Nam, không theo ngày UTC", () => {
    // 01/01/2027 07:30 giờ Việt Nam: ở Los Angeles vẫn đang là ngày 31/12/2026.
    const startAt = at(NEW_YEAR, "07:30")
    expect(startAt.getDate()).toBe(31)
    const q = quotePrice({
      court,
      startAt,
      endAt: at(NEW_YEAR, "08:30"),
      rules: RULES,
      holidayDateKeys: HOLIDAYS,
    })
    expect(q.dayType).toBe("HOLIDAY")
    expect(q.total).toBe(160_000)
  })

  it("từ chối đơn qua nửa đêm, thời gian không hợp lệ, giờ lẻ giây", () => {
    const base = { court, rules: RULES, holidayDateKeys: HOLIDAYS }
    expect(() =>
      quotePrice({ ...base, startAt: at(MONDAY, "23:30"), endAt: at("2027-01-05", "00:30") })
    ).toThrow(/trong một ngày/)
    expect(() =>
      quotePrice({ ...base, startAt: new Date("x"), endAt: at(MONDAY, "08:00") })
    ).toThrow(/không hợp lệ/)
    expect(() =>
      quotePrice({
        ...base,
        startAt: new Date(at(MONDAY, "08:00").getTime() + 1000),
        endAt: at(MONDAY, "09:00"),
      })
    ).toThrow(PricingError)
  })
})

describe("quoteLines", () => {
  it("gộp các ô liền nhau cùng giá", async () => {
    const { quoteLines } = await import("./pricing")
    const slot = (startMinute: number, pricePerHour: number) => ({
      startMinute,
      endMinute: startMinute + 30,
      pricePerHour,
      price: pricePerHour / 2,
      source: "sport" as const,
    })
    expect(
      quoteLines({ slots: [slot(960, 80_000), slot(990, 80_000), slot(1020, 120_000)] })
    ).toEqual([
      { startMinute: 960, endMinute: 1020, pricePerHour: 80_000, amount: 80_000 },
      { startMinute: 1020, endMinute: 1050, pricePerHour: 120_000, amount: 60_000 },
    ])
  })
})
