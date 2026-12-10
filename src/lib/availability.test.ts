import { describe, expect, it } from "vitest"

import {
  type AvailabilityGrid,
  bookableDateKeys,
  buildAvailabilityGrid,
  checkSelection,
  dragSelection,
  isBookableDate,
  nextSelection,
  SLOT_STARTS,
} from "./availability"
import type { PriceRuleRow } from "./pricing"
import { vnDateTime } from "./time"

const H = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number)
  return h * 60 + m
}

const DATE = "2027-01-04" // Thứ hai
const at = (hhmm: string, date = DATE) => vnDateTime(date, H(hhmm))
// "Bây giờ" là 08:10 sáng cùng ngày: các ô trước 09:10 là quá sớm.
const NOW = at("08:10")

const courts = [
  { id: "a", name: "Sân 1", sport: "BADMINTON" },
  { id: "b", name: "Sân 2", sport: "BADMINTON" },
]

const rules: PriceRuleRow[] = [
  {
    sport: "BADMINTON",
    courtId: null,
    dayType: "WEEKDAY",
    startMinute: H("07:00"),
    endMinute: H("17:00"),
    pricePerHour: 80_000,
  },
  {
    sport: "BADMINTON",
    courtId: null,
    dayType: "WEEKDAY",
    startMinute: H("17:00"),
    endMinute: H("22:00"),
    pricePerHour: 120_000,
  },
]

function grid(overrides: Partial<Parameters<typeof buildAvailabilityGrid>[0]> = {}) {
  return buildAvailabilityGrid({
    date: DATE,
    now: NOW,
    courts,
    bookings: [
      // Đã thanh toán: 10:00-11:00 sân 1.
      {
        courtId: "a",
        startAt: at("10:00"),
        endAt: at("11:00"),
        status: "CONFIRMED",
        expiresAt: null,
      },
      // Đang giữ chờ thanh toán, còn hạn: 12:00-12:30 sân 1.
      {
        courtId: "a",
        startAt: at("12:00"),
        endAt: at("12:30"),
        status: "PENDING_PAYMENT",
        expiresAt: at("08:20"),
      },
      // Chờ thanh toán nhưng đã quá hạn: coi như trống.
      {
        courtId: "a",
        startAt: at("13:00"),
        endAt: at("14:00"),
        status: "PENDING_PAYMENT",
        expiresAt: at("08:00"),
      },
      // Đã hủy: trống.
      {
        courtId: "a",
        startAt: at("15:00"),
        endAt: at("16:00"),
        status: "CANCELLED",
        expiresAt: null,
      },
    ],
    blocks: [{ courtId: "b", startAt: at("18:00"), endAt: at("19:30") }],
    rules,
    holidayDateKeys: [],
    ...overrides,
  })
}

const cellOf = (g: AvailabilityGrid, courtId: string, hhmm: string) =>
  g.courts.find((c) => c.id === courtId)!.cells.find((c) => c.start === H(hhmm))!

describe("buildAvailabilityGrid", () => {
  it("30 cột từ 07:00 đến 21:30, mỗi sân một hàng", () => {
    const g = grid()
    expect(SLOT_STARTS).toHaveLength(30)
    expect(g.slotStarts[0]).toBe(H("07:00"))
    expect(g.slotStarts.at(-1)).toBe(H("21:30"))
    expect(g.courts.map((c) => c.cells.length)).toEqual([30, 30])
  })

  it("đơn đã xác nhận và đơn đang giữ còn hạn là đã đặt", () => {
    const g = grid()
    expect(cellOf(g, "a", "10:00").state).toBe("booked")
    expect(cellOf(g, "a", "10:30").state).toBe("booked")
    expect(cellOf(g, "a", "11:00").state).toBe("free") // giờ kết thúc không tính
    expect(cellOf(g, "a", "12:00").state).toBe("booked")
  })

  it("đơn chờ thanh toán đã quá hạn và đơn đã hủy coi như trống", () => {
    const g = grid()
    expect(cellOf(g, "a", "13:00").state).toBe("free")
    expect(cellOf(g, "a", "15:30").state).toBe("free")
  })

  it("khóa sân chỉ ảnh hưởng đúng sân đó, khóa lệch giữa ô vẫn khóa cả ô", () => {
    const g = grid()
    expect(cellOf(g, "b", "18:00").state).toBe("blocked")
    expect(cellOf(g, "b", "19:00").state).toBe("blocked")
    expect(cellOf(g, "b", "19:30").state).toBe("free")
    expect(cellOf(g, "a", "18:00").state).toBe("free")

    const partial = grid({ blocks: [{ courtId: "b", startAt: at("09:45"), endAt: at("09:50") }] })
    expect(cellOf(partial, "b", "09:30").state).toBe("blocked")
  })

  it("ô đã qua hoặc còn dưới 1 giờ nữa bị đánh dấu quá sớm", () => {
    const g = grid()
    expect(cellOf(g, "b", "07:00").tooSoon).toBe(true)
    expect(cellOf(g, "b", "09:00").tooSoon).toBe(true) // 09:00 < 08:10 + 1 giờ
    expect(cellOf(g, "b", "09:30").tooSoon).toBe(false)
    // Ngày mai thì không ô nào quá sớm.
    const tomorrow = grid({ date: "2027-01-05", bookings: [], blocks: [] })
    expect(tomorrow.courts[0].cells.some((c) => c.tooSoon)).toBe(false)
  })

  it("mỗi ô có giá theo bộ tính giá", () => {
    const g = grid()
    expect(cellOf(g, "a", "16:30").pricePerHour).toBe(80_000)
    expect(cellOf(g, "a", "17:00").pricePerHour).toBe(120_000)
    expect(grid({ rules: [] }).courts[0].cells[0].pricePerHour).toBeNull()
  })
})

describe("ngày được phép đặt", () => {
  it("hôm nay đến +7 ngày theo lịch Việt Nam", () => {
    // 23:30 ngày 03/01 giờ Việt Nam: "hôm nay" là 03/01 dù theo UTC đã là ngày 03 lúc 16:30.
    const now = at("23:30", "2027-01-03")
    const keys = bookableDateKeys(now)
    expect(keys).toHaveLength(8)
    expect(keys[0]).toBe("2027-01-03")
    expect(keys.at(-1)).toBe("2027-01-10")
    expect(isBookableDate("2027-01-10", now)).toBe(true)
    expect(isBookableDate("2027-01-11", now)).toBe(false)
    expect(isBookableDate("2027-01-02", now)).toBe(false)
  })
})

describe("checkSelection", () => {
  const g = grid()

  it("đoạn liên tiếp các ô trống: hợp lệ, tính tổng tiền", () => {
    const result = checkSelection(g, { courtId: "a", start: H("16:00"), end: H("18:00") })
    expect(result).toMatchObject({ ok: true, total: 200_000 })
  })

  it("quá 2 giờ, chứa ô đã đặt, quá sớm, sai bước giờ: không hợp lệ", () => {
    expect(checkSelection(g, { courtId: "a", start: H("15:00"), end: H("17:30") }).ok).toBe(false)
    expect(checkSelection(g, { courtId: "a", start: H("09:30"), end: H("10:30") }).ok).toBe(false)
    expect(checkSelection(g, { courtId: "b", start: H("08:30"), end: H("09:30") }).ok).toBe(false)
    expect(checkSelection(g, { courtId: "b", start: H("09:45"), end: H("10:15") }).ok).toBe(false)
    expect(checkSelection(g, { courtId: "b", start: H("21:30"), end: H("22:30") }).ok).toBe(false)
    expect(checkSelection(g, { courtId: "x", start: H("16:00"), end: H("17:00") }).ok).toBe(false)
  })
})

describe("nextSelection (bấm từng ô)", () => {
  const g = grid()

  it("bấm ô đầu rồi ô sau cùng sân: mở rộng thành đoạn liên tiếp", () => {
    const first = nextSelection(g, null, "a", H("16:00"))
    expect(first).toEqual({ courtId: "a", start: H("16:00"), end: H("16:30") })
    expect(nextSelection(g, first, "a", H("17:00"))).toEqual({
      courtId: "a",
      start: H("16:00"),
      end: H("17:30"),
    })
    // Bấm ô phía trước cũng mở rộng về trước.
    expect(nextSelection(g, first, "a", H("15:30"))?.start).toBe(H("15:30"))
  })

  it("mở rộng quá 4 ô hoặc vắt qua ô đã đặt: bắt đầu lại từ ô vừa bấm", () => {
    const first = { courtId: "a", start: H("14:00"), end: H("14:30") }
    expect(nextSelection(g, first, "a", H("16:00"))).toEqual({
      courtId: "a",
      start: H("16:00"),
      end: H("16:30"),
    })
    const beforeBooked = { courtId: "a", start: H("09:30"), end: H("10:00") }
    expect(nextSelection(g, beforeBooked, "a", H("11:00"))?.start).toBe(H("11:00"))
  })

  it("bấm sân khác thì chọn lại; bấm lại ô duy nhất thì bỏ chọn; ô không chọn được thì giữ nguyên", () => {
    const current = { courtId: "a", start: H("16:00"), end: H("16:30") }
    expect(nextSelection(g, current, "b", H("16:00"))?.courtId).toBe("b")
    expect(nextSelection(g, current, "a", H("16:00"))).toBeNull()
    expect(nextSelection(g, current, "a", H("10:00"))).toBe(current)
  })
})

describe("dragSelection (kéo chuột)", () => {
  const g = grid()

  it("kéo xuôi hoặc ngược đều cho đoạn liên tiếp", () => {
    expect(dragSelection(g, "a", H("16:00"), H("17:00"))).toEqual({
      courtId: "a",
      start: H("16:00"),
      end: H("17:30"),
    })
    expect(dragSelection(g, "a", H("17:00"), H("16:00"))?.start).toBe(H("16:00"))
  })

  it("kéo quá 4 ô hoặc qua ô đã đặt: không hợp lệ", () => {
    expect(dragSelection(g, "a", H("16:00"), H("18:00"))).toBeNull()
    expect(dragSelection(g, "a", H("09:30"), H("11:00"))).toBeNull()
  })
})
