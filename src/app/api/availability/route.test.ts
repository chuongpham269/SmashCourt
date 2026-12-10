// @vitest-environment node
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { buildAvailabilityGrid } from "@/lib/availability"
import { vnDateTime } from "@/lib/time"

const getAvailability = vi.fn()
vi.mock("@/lib/availability-data", () => ({ getAvailability }))

const { GET } = await import("./route")

// "Bây giờ" là 08:00 ngày 04/01/2027 giờ Việt Nam.
const NOW = vnDateTime("2027-01-04", 8 * 60)

const call = (query: string) => GET(new NextRequest(`http://localhost/api/availability?${query}`))

describe("GET /api/availability", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(NOW)
    getAvailability.mockReset()
    getAvailability.mockImplementation(async (_sport: string, date: string, now: Date) =>
      buildAvailabilityGrid({
        date,
        now,
        courts: [{ id: "a", name: "Sân 1", sport: "BADMINTON" }],
        bookings: [],
        blocks: [],
        rules: [],
        holidayDateKeys: [],
      })
    )
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("trả về lưới của môn và ngày được hỏi, không cache", async () => {
    const res = await call("sport=cau-long&date=2027-01-05")
    expect(res.status).toBe(200)
    expect(res.headers.get("cache-control")).toBe("no-store")
    const body = await res.json()
    expect(body).toMatchObject({ sport: "cau-long", date: "2027-01-05", dayType: "WEEKDAY" })
    expect(body.courts[0].cells).toHaveLength(30)
    expect(getAvailability).toHaveBeenCalledWith("BADMINTON", "2027-01-05", NOW)
  })

  it("thiếu hoặc sai môn: 400", async () => {
    expect((await call("date=2027-01-05")).status).toBe(400)
    const res = await call("sport=bong-da&date=2027-01-05")
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/Môn không hợp lệ/)
  })

  it("ngày sai định dạng hoặc ngoài khoảng hôm nay đến +7 ngày: 400", async () => {
    expect((await call("sport=tennis&date=04-01-2027")).status).toBe(400)
    expect((await call("sport=tennis&date=2027-02-30")).status).toBe(400)
    expect((await call("sport=tennis&date=2027-01-03")).status).toBe(400)
    const res = await call("sport=tennis&date=2027-01-12")
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/7 ngày/)
    expect(getAvailability).not.toHaveBeenCalled()
  })

  it("ngày cuối cùng được phép (+7) vẫn xem được", async () => {
    expect((await call("sport=pickleball&date=2027-01-11")).status).toBe(200)
  })
})
