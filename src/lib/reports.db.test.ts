// @vitest-environment node
//
// Test báo cáo với dữ liệu mẫu cố định trên database thật: 2 sân tạm (ẩn), vài khách tạm, đơn
// và lịch khóa vào ngày 04–06/03/2030 (xa hiện tại, không đụng dữ liệu thật). Báo cáo được giới
// hạn trong 2 sân này. Xóa sạch sau khi chạy. Tự bỏ qua khi chưa có DATABASE_URL.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { generateBookingCode } from "./booking-code"
import { vnDateTime } from "./time"

vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }))

const hasDb = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDb)("báo cáo (cần DATABASE_URL)", { timeout: 60_000 }, async () => {
  const { db } = await import("@/lib/db")
  const { getReport } = await import("./reports")

  const tag = randomUUID().slice(0, 8)
  const userIds: string[] = []
  const courtIds: string[] = []
  let u1: string
  let u2: string

  const t = (day: string, hhmm: string) =>
    vnDateTime(day, Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)))

  async function booking(
    courtId: string,
    day: string,
    start: string,
    end: string,
    price: number,
    who: { userId?: string; guest?: [string, string] },
    status: "CONFIRMED" | "REFUNDED" | "CANCELLED_REFUND_PENDING" = "CONFIRMED"
  ) {
    await db.booking.create({
      data: {
        code: generateBookingCode(),
        courtId,
        userId: who.userId ?? null,
        guestName: who.guest?.[0],
        guestPhone: who.guest?.[1],
        source: who.guest ? "ADMIN" : "ONLINE",
        startAt: t(day, start),
        endAt: t(day, end),
        totalPrice: price,
        status,
        createdById: u1,
      },
    })
  }

  beforeAll(async () => {
    for (const name of ["Khách Báo Cáo 1", "Khách Báo Cáo 2"]) {
      const u = await db.user.create({
        data: {
          name,
          email: `report-${tag}-${userIds.length}@example.com`,
          passwordHash: "x",
          emailVerified: new Date(),
        },
      })
      userIds.push(u.id)
    }
    ;[u1, u2] = userIds
    for (const suffix of ["A", "B"]) {
      const c = await db.court.create({
        data: {
          name: `Test Báo Cáo ${tag} ${suffix}`,
          sport: "BADMINTON",
          surface: "Test",
          indoor: true,
          isActive: false,
          sortOrder: 990 + courtIds.length,
        },
      })
      courtIds.push(c.id)
    }
    const [a, b] = courtIds
    // Sân A
    await booking(a, "2030-03-04", "18:00", "19:30", 150_000, { userId: u1 })
    await booking(a, "2030-03-05", "07:00", "08:00", 80_000, { userId: u1 })
    await booking(a, "2030-03-05", "09:00", "10:00", 100_000, { userId: u2 }, "REFUNDED")
    await booking(
      a,
      "2030-03-05",
      "10:00",
      "11:00",
      100_000,
      { userId: u2 },
      "CANCELLED_REFUND_PENDING"
    )
    // Khóa 12–15 và 14–16 chồng nhau (gộp = 4 giờ), khóa 21:00 tới 09:00 hôm sau (trong kỳ: 1 giờ).
    await db.courtBlock.createMany({
      data: [
        {
          courtId: a,
          startAt: t("2030-03-05", "12:00"),
          endAt: t("2030-03-05", "15:00"),
          createdById: u1,
        },
        {
          courtId: a,
          startAt: t("2030-03-05", "14:00"),
          endAt: t("2030-03-05", "16:00"),
          createdById: u1,
        },
        {
          courtId: a,
          startAt: t("2030-03-05", "21:00"),
          endAt: t("2030-03-06", "09:00"),
          createdById: u1,
        },
      ],
    })
    // Sân B: khách lẻ admin tạo hộ, và một đơn ngoài kỳ báo cáo.
    await booking(b, "2030-03-04", "18:00", "20:00", 200_000, {
      guest: ["Khách lẻ Test", "0900000001"],
    })
    await booking(b, "2030-03-06", "08:00", "09:00", 50_000, { userId: u2 })
  })

  afterAll(async () => {
    await db.courtBlock.deleteMany({ where: { courtId: { in: courtIds } } })
    await db.booking.deleteMany({ where: { courtId: { in: courtIds } } })
    await db.court.deleteMany({ where: { id: { in: courtIds } } })
    await db.user.deleteMany({ where: { id: { in: userIds } } })
  })

  const scope = () => ({ from: "2030-03-04", to: "2030-03-05", sport: null, courtIds })

  it("doanh thu theo ngày, theo tháng và tổng quan chỉ tính đơn CONFIRMED", async () => {
    const r = await getReport(scope())
    expect(r.byDay).toEqual([
      { date: "2030-03-04", revenue: 350_000, bookings: 2, hours: 3.5 },
      { date: "2030-03-05", revenue: 80_000, bookings: 1, hours: 1 },
    ])
    expect(r.byMonth).toEqual([{ month: "2030-03", revenue: 430_000, bookings: 3 }])
    expect(r.summary).toMatchObject({
      revenue: 430_000,
      bookings: 3,
      hours: 4.5,
      customers: 2,
      refunded: 100_000,
      refundPending: 100_000,
    })
    expect(r.summary.occupancy).toBeCloseTo(4.5 / 55, 5)
  })

  it("tỉ lệ lấp đầy trừ giờ khóa (gộp lịch khóa chồng nhau, chỉ tính trong giờ mở cửa)", async () => {
    const r = await getReport(scope())
    const [a, b] = r.courts
    expect(a).toMatchObject({ bookedHours: 2.5, blockedHours: 5, availableHours: 25 })
    expect(a.rate).toBeCloseTo(0.1, 5)
    expect(b).toMatchObject({ bookedHours: 2, blockedHours: 0, availableHours: 30 })
    expect(r.sports).toEqual([
      expect.objectContaining({
        sport: "BADMINTON",
        courts: 2,
        bookedHours: 4.5,
        availableHours: 55,
      }),
    ])
  })

  it("giờ cao điểm theo thứ x giờ", async () => {
    const r = await getReport(scope())
    const cell = (dow: number, hour: number) =>
      r.heatmap.find((c) => c.dow === dow && c.hour === hour)?.hours ?? 0
    // 04/03/2030 là thứ hai (dow 1).
    expect(cell(1, 18)).toBe(2)
    expect(cell(1, 19)).toBe(1.5)
    expect(cell(2, 7)).toBe(1)
    expect(r.heatmap.reduce((s, c) => s + c.hours, 0)).toBe(4.5)
  })

  it("khách thân thiết xếp theo số lượt rồi tổng chi, gồm cả khách lẻ", async () => {
    const r = await getReport(scope())
    expect(
      r.topCustomers.map((c) => ({ name: c.name, guest: c.guest, n: c.bookings, spent: c.spent }))
    ).toEqual([
      { name: "Khách Báo Cáo 1", guest: false, n: 2, spent: 230_000 },
      { name: "Khách lẻ Test", guest: true, n: 1, spent: 200_000 },
    ])
  })

  it("lọc theo môn: môn khác thì trống", async () => {
    const r = await getReport({ ...scope(), sport: "TENNIS" })
    expect(r.summary.revenue).toBe(0)
    expect(r.courts).toEqual([])
    expect(r.summary.occupancy).toBeNull()
  })
})
