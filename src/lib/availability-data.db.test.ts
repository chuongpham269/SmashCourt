// @vitest-environment node
//
// Test tích hợp lịch trống trên database thật (dữ liệu seed). Chỉ đọc, không ghi gì.
// Tự bỏ qua khi chưa có DATABASE_URL.
import { describe, expect, it } from "vitest"

import { isBlockingBooking } from "./availability"
import { toVnDateKey, toVnMinuteOfDay } from "./time"

const hasDb = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDb)("getAvailability (cần DATABASE_URL, dữ liệu seed)", async () => {
  const { db } = await import("@/lib/db")
  const { getAvailability } = await import("./availability-data")

  it("đơn đang giữ sân trong seed hiện là đã đặt đúng ô", async () => {
    const now = new Date()
    const upcoming = await db.booking.findMany({
      where: { status: "CONFIRMED", startAt: { gt: now } },
      include: { court: true },
      orderBy: { startAt: "asc" },
      take: 1,
    })
    if (upcoming.length === 0) return // seed cũ không còn đơn tương lai thì bỏ qua
    const booking = upcoming[0]
    expect(isBlockingBooking(booking, now)).toBe(true)

    const date = toVnDateKey(booking.startAt)
    const grid = await getAvailability(booking.court.sport, date, now)
    const row = grid.courts.find((c) => c.id === booking.courtId)!
    const cell = row.cells.find((c) => c.start === toVnMinuteOfDay(booking.startAt))!
    expect(cell.state).toBe("booked")
  }, 20_000)

  it("mọi sân đang hoạt động của môn đều có hàng, mọi ô đều có giá", async () => {
    const date = toVnDateKey(new Date())
    const grid = await getAvailability("PICKLEBALL", date)
    const activeCount = await db.court.count({ where: { sport: "PICKLEBALL", isActive: true } })
    expect(grid.courts).toHaveLength(activeCount)
    expect(grid.courts.every((c) => c.cells.every((cell) => cell.pricePerHour !== null))).toBe(true)
  }, 20_000)
})
