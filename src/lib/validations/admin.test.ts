import { describe, expect, it } from "vitest"

import { courtBlockSchema, courtSchema, holidaySchema, priceRuleSchema } from "./admin"

const uuid = "0196f3c2-8b1e-7c3a-9d4e-1a2b3c4d5e6f"

describe("courtSchema", () => {
  const base = {
    name: "  Sân 11 ",
    sport: "BADMINTON",
    surface: "Thảm PU",
    indoor: true,
    description: "",
    amenities: "Bãi giữ xe\n\n  Wifi \nBãi giữ xe",
    sortOrder: "3",
    isActive: true,
  }

  it("chuẩn hóa tên, tiện ích (bỏ dòng trống, trùng) và thứ tự", () => {
    const data = courtSchema.parse(base)
    expect(data.name).toBe("Sân 11")
    expect(data.amenities).toEqual(["Bãi giữ xe", "Wifi"])
    expect(data.sortOrder).toBe(3)
  })

  it("báo lỗi khi thiếu tên hoặc môn lạ", () => {
    const result = courtSchema.safeParse({ ...base, name: " ", sport: "FOOTBALL" })
    expect(result.success).toBe(false)
    const paths = result.error!.issues.map((i) => i.path[0])
    expect(paths).toEqual(expect.arrayContaining(["name", "sport"]))
  })
})

describe("priceRuleSchema", () => {
  const base = {
    sport: "TENNIS",
    courtId: "",
    dayType: "WEEKEND",
    start: "07:00",
    end: "16:00",
    pricePerHour: "150000",
  }

  it("đổi giờ sang phút, courtId rỗng thành null", () => {
    expect(priceRuleSchema.parse(base)).toEqual({
      sport: "TENNIS",
      courtId: null,
      dayType: "WEEKEND",
      start: 420,
      end: 960,
      pricePerHour: 150000,
    })
  })

  it("nhận courtId là uuid", () => {
    expect(priceRuleSchema.parse({ ...base, courtId: uuid }).courtId).toBe(uuid)
  })

  it.each([
    [{ start: "06:30" }, "start"],
    [{ end: "22:30" }, "end"],
    [{ start: "07:15" }, "start"],
    [{ start: "16:00", end: "16:00" }, "end"],
    [{ pricePerHour: "150500" }, "pricePerHour"],
    [{ pricePerHour: "0" }, "pricePerHour"],
  ])("từ chối %o", (patch, field) => {
    const result = priceRuleSchema.safeParse({ ...base, ...patch })
    expect(result.success).toBe(false)
    expect(result.error!.issues[0].path[0]).toBe(field)
  })
})

describe("holidaySchema", () => {
  it("nhận ngày hợp lệ", () => {
    expect(holidaySchema.parse({ date: "2026-09-02", name: " Quốc khánh " })).toEqual({
      date: "2026-09-02",
      name: "Quốc khánh",
    })
  })
  it("từ chối ngày sai", () => {
    expect(holidaySchema.safeParse({ date: "2026-02-30", name: "X" }).success).toBe(false)
  })
})

describe("courtBlockSchema", () => {
  const base = {
    courtIds: [uuid],
    startDate: "2026-12-20",
    startTime: "07:00",
    endDate: "2026-12-20",
    endTime: "12:00",
  }

  it("mặc định lý do rỗng và chưa xác nhận trùng đơn", () => {
    expect(courtBlockSchema.parse(base)).toMatchObject({
      startTime: 420,
      endTime: 720,
      reason: "",
      confirmConflicts: false,
    })
  })

  it("khoảng nhiều ngày được phép, kể cả giờ kết thúc sớm hơn giờ bắt đầu", () => {
    const data = { ...base, startTime: "18:00", endDate: "2026-12-21", endTime: "09:00" }
    expect(courtBlockSchema.safeParse(data).success).toBe(true)
  })

  it("từ chối kết thúc trước bắt đầu và không chọn sân", () => {
    expect(courtBlockSchema.safeParse({ ...base, endTime: "07:00" }).success).toBe(false)
    expect(courtBlockSchema.safeParse({ ...base, endDate: "2026-12-19" }).success).toBe(false)
    expect(courtBlockSchema.safeParse({ ...base, courtIds: [] }).success).toBe(false)
  })
})
