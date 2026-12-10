import { describe, expect, it } from "vitest"

import { buildPriceTable, minPricePerHour, type PriceRuleRow } from "./price-table"

const rule = (r: Partial<PriceRuleRow> & Pick<PriceRuleRow, "dayType" | "pricePerHour">) =>
  ({ sport: "TENNIS", courtId: null, startMinute: 420, endMinute: 1320, ...r }) as PriceRuleRow

const rules: PriceRuleRow[] = [
  rule({ dayType: "WEEKDAY", startMinute: 1020, endMinute: 1320, pricePerHour: 280_000 }),
  rule({ dayType: "WEEKDAY", startMinute: 420, endMinute: 1020, pricePerHour: 200_000 }),
  rule({ dayType: "WEEKEND", pricePerHour: 250_000 }),
  rule({ dayType: "HOLIDAY", pricePerHour: 360_000 }),
  // Sân trung tâm chỉ có giá riêng cho ngày thường.
  rule({ dayType: "WEEKDAY", courtId: "center", pricePerHour: 260_000 }),
  // Giá của môn khác không được lẫn vào.
  rule({ dayType: "WEEKDAY", sport: "BADMINTON", pricePerHour: 80_000 }),
]

describe("buildPriceTable", () => {
  it("sân thường dùng giá chung của môn, sắp theo giờ", () => {
    const table = buildPriceTable(rules, { id: "san-2", sport: "TENNIS" })
    expect(table.WEEKDAY).toEqual([
      { startMinute: 420, endMinute: 1020, pricePerHour: 200_000 },
      { startMinute: 1020, endMinute: 1320, pricePerHour: 280_000 },
    ])
    expect(table.HOLIDAY).toEqual([{ startMinute: 420, endMinute: 1320, pricePerHour: 360_000 }])
  })

  it("giá riêng chỉ cho một phần ngày: phần còn lại vẫn dùng giá chung", () => {
    const partial = [
      ...rules,
      rule({
        dayType: "WEEKEND",
        courtId: "san-3",
        startMinute: 1020,
        endMinute: 1320,
        pricePerHour: 300_000,
      }),
    ]
    expect(buildPriceTable(partial, { id: "san-3", sport: "TENNIS" }).WEEKEND).toEqual([
      { startMinute: 420, endMinute: 1020, pricePerHour: 250_000 },
      { startMinute: 1020, endMinute: 1320, pricePerHour: 300_000 },
    ])
  })

  it("các khung liền nhau cùng giá được gộp, giờ không có giá bị bỏ trống", () => {
    const gappy: PriceRuleRow[] = [
      rule({ dayType: "WEEKDAY", startMinute: 420, endMinute: 600, pricePerHour: 100_000 }),
      rule({ dayType: "WEEKDAY", startMinute: 600, endMinute: 720, pricePerHour: 100_000 }),
      rule({ dayType: "WEEKDAY", startMinute: 780, endMinute: 900, pricePerHour: 150_000 }),
    ]
    expect(buildPriceTable(gappy, { id: "x", sport: "TENNIS" }).WEEKDAY).toEqual([
      { startMinute: 420, endMinute: 720, pricePerHour: 100_000 },
      { startMinute: 780, endMinute: 900, pricePerHour: 150_000 },
    ])
  })

  it("sân có giá riêng thì dùng giá riêng cho loại ngày đó, các loại ngày khác vẫn dùng giá chung", () => {
    const table = buildPriceTable(rules, { id: "center", sport: "TENNIS" })
    expect(table.WEEKDAY).toEqual([{ startMinute: 420, endMinute: 1320, pricePerHour: 260_000 }])
    expect(table.WEEKEND[0].pricePerHour).toBe(250_000)
  })
})

describe("minPricePerHour", () => {
  it("lấy giá thấp nhất trên mọi loại ngày", () => {
    expect(minPricePerHour(buildPriceTable(rules, { id: "san-2", sport: "TENNIS" }))).toBe(200_000)
  })

  it("sân chưa có giá thì trả về null", () => {
    expect(minPricePerHour(buildPriceTable([], { id: "x", sport: "TENNIS" }))).toBeNull()
  })
})
