// @vitest-environment node
//
// Test tích hợp báo giá trên database thật (dữ liệu seed). Chỉ đọc, không ghi gì.
// Tự bỏ qua khi chưa có DATABASE_URL.
import { describe, expect, it, vi } from "vitest"

import { vnDateTime } from "./time"

const hasDb = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDb)("getPriceQuote (cần DATABASE_URL, dữ liệu seed)", async () => {
  const { db } = await import("@/lib/db")
  const { getPriceQuote } = await import("./price-quote")

  const tennis = await db.court.findMany({ where: { sport: "TENNIS" }, orderBy: { name: "asc" } })
  const center = tennis.find((c) => c.name === "Sân 1")!
  const normal = tennis.find((c) => c.name === "Sân 2")!
  // 2027-01-04 là Thứ hai; 2027-01-01 là ngày lễ trong seed.
  const at = (dateKey: string, hhmm: string) => {
    const [h, m] = hhmm.split(":").map(Number)
    return vnDateTime(dateKey, h * 60 + m)
  }

  it("sân thường: giá chung của môn, vắt qua giờ cao điểm", async () => {
    const result = await getPriceQuote({
      courtId: normal.id,
      startAt: at("2027-01-04", "16:00"),
      endAt: at("2027-01-04", "18:00"),
    })
    expect(result.ok && result.quote.total).toBe(480_000) // 200.000 + 280.000
  })

  it("sân trung tâm: giá riêng của sân", async () => {
    const result = await getPriceQuote({
      courtId: center.id,
      startAt: at("2027-01-04", "16:00"),
      endAt: at("2027-01-04", "18:00"),
    })
    expect(result.ok && result.quote.total).toBe(600_000) // 260.000 + 340.000
    expect(result.ok && result.quote.slots.every((s) => s.source === "court")).toBe(true)
  })

  it("ngày lễ lấy từ bảng holidays", async () => {
    const result = await getPriceQuote({
      courtId: normal.id,
      startAt: at("2027-01-01", "09:00"),
      endAt: at("2027-01-01", "10:00"),
    })
    expect(result.ok && result.quote.dayType).toBe("HOLIDAY")
    expect(result.ok && result.quote.total).toBe(360_000)
  })

  it("ngoài giờ có giá: báo lỗi chung cho khách, ghi log chi tiết cho admin", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    const result = await getPriceQuote({
      courtId: normal.id,
      startAt: at("2027-01-04", "21:30"),
      endAt: at("2027-01-04", "22:30"),
    })
    expect(result).toMatchObject({ ok: false, code: "missing_rule" })
    expect(log).toHaveBeenCalledWith("[pricing]", expect.stringContaining("22:00"))
    log.mockRestore()
  })

  it("sân không tồn tại", async () => {
    const result = await getPriceQuote({
      courtId: "00000000-0000-0000-0000-000000000000",
      startAt: at("2027-01-04", "09:00"),
      endAt: at("2027-01-04", "10:00"),
    })
    expect(result).toMatchObject({ ok: false, code: "court_not_found" })
  })

  it("tính lại giá của các đơn mẫu khớp với số tiền đã lưu", async () => {
    const bookings = await db.booking.findMany({ take: 15, orderBy: { startAt: "asc" } })
    expect(bookings.length).toBeGreaterThan(0)
    for (const b of bookings) {
      const result = await getPriceQuote({ courtId: b.courtId, startAt: b.startAt, endAt: b.endAt })
      expect(result.ok && result.quote.total, `đơn ${b.code}`).toBe(b.totalPrice)
    }
  }, 30_000) // mỗi đơn vài truy vấn tới database ở xa
})
