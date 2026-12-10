import { describe, expect, it } from "vitest"

import { analyzeDayRules, findGaps, findOverlaps, formatRange } from "./price-rule-analysis"

const r = (id: string, start: string, end: string) => {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
  return { id, startMinute: m(start), endMinute: m(end) }
}

describe("findOverlaps", () => {
  it("khung nối tiếp nhau không bị coi là chồng", () => {
    expect(findOverlaps([r("a", "07:00", "16:00"), r("b", "16:00", "22:00")])).toEqual([])
  })

  it("báo đoạn bị chồng", () => {
    const overlaps = findOverlaps([r("b", "15:00", "22:00"), r("a", "07:00", "16:00")])
    expect(overlaps).toHaveLength(1)
    expect(overlaps[0]).toMatchObject({ a: "a", b: "b" })
    expect(formatRange(overlaps[0].range)).toBe("15:00–16:00")
  })

  it("khung nằm gọn trong khung khác", () => {
    const overlaps = findOverlaps([r("a", "07:00", "22:00"), r("b", "17:00", "19:00")])
    expect(formatRange(overlaps[0].range)).toBe("17:00–19:00")
  })

  it("nhiều khung chồng nhau báo đủ từng cặp", () => {
    const overlaps = findOverlaps([
      r("a", "07:00", "12:00"),
      r("b", "10:00", "14:00"),
      r("c", "11:00", "13:00"),
    ])
    expect(overlaps.map((o) => `${o.a}${o.b}`).sort()).toEqual(["ab", "ac", "bc"])
  })
})

describe("findGaps", () => {
  it("không có khung nào thì hở cả ngày", () => {
    expect(findGaps([]).map(formatRange)).toEqual(["07:00–22:00"])
  })

  it("phủ kín thì không hở", () => {
    expect(findGaps([r("a", "07:00", "16:00"), r("b", "16:00", "22:00")])).toEqual([])
  })

  it("báo khoảng hở ở đầu, giữa và cuối", () => {
    const gaps = findGaps([r("a", "08:00", "12:00"), r("b", "13:00", "21:00")])
    expect(gaps.map(formatRange)).toEqual(["07:00–08:00", "12:00–13:00", "21:00–22:00"])
  })

  it("khung chồng nhau vẫn tính đúng phần phủ", () => {
    expect(findGaps([r("a", "07:00", "15:00"), r("b", "10:00", "22:00")])).toEqual([])
  })
})

describe("analyzeDayRules", () => {
  it("giá riêng của sân chỉ cần phủ cùng với giá chung", () => {
    const result = analyzeDayRules({
      scopeRules: [r("own", "17:00", "21:00")],
      fallbackRules: [r("g1", "07:00", "16:00")],
    })
    expect(result.overlaps).toEqual([])
    expect(result.gaps.map(formatRange)).toEqual(["16:00–17:00", "21:00–22:00"])
  })

  it("giá riêng chồng giá chung là bình thường (giá riêng được ưu tiên)", () => {
    const result = analyzeDayRules({
      scopeRules: [r("own", "17:00", "21:00")],
      fallbackRules: [r("g1", "07:00", "22:00")],
    })
    expect(result).toEqual({ overlaps: [], gaps: [] })
  })
})
