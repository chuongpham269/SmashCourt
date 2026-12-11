// @vitest-environment node
//
// Test tích hợp lớp truy vấn sân trên database thật (dữ liệu seed). Chỉ đọc, không ghi gì.
// Tự bỏ qua khi chưa có DATABASE_URL.
import { describe, expect, it, vi } from "vitest"

// cacheLife/cacheTag chỉ chạy được bên trong Next.js; trong test thì bỏ qua.
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }))

const hasDb = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDb)("dữ liệu sân (cần DATABASE_URL, dữ liệu seed)", async () => {
  const { getCourtCards, getCourtDetail, getCourtReviews, getSportSummaries } =
    await import("./courts")
  const { db } = await import("@/lib/db")

  it("liệt kê sân theo thứ tự môn: cầu lông, tennis, pickleball", async () => {
    const cards = await getCourtCards()
    expect(cards.length).toBeGreaterThan(0)
    const order = cards.map((c) => c.sport)
    const firstTennis = order.indexOf("TENNIS")
    const firstPickleball = order.indexOf("PICKLEBALL")
    expect(order.lastIndexOf("BADMINTON")).toBeLessThan(firstTennis)
    expect(order.lastIndexOf("TENNIS")).toBeLessThan(firstPickleball)
  })

  it("sân có giá riêng hiện giá riêng, sân khác hiện giá chung của môn", async () => {
    const tennis = (await getCourtCards()).filter((c) => c.sport === "TENNIS")
    const center = tennis.find((c) => c.name === "Sân 1")
    const other = tennis.find((c) => c.name === "Sân 2")
    expect(center?.priceFrom).toBe(260_000)
    expect(other?.priceFrom).toBe(200_000)
  })

  it("tóm tắt môn: đếm sân và giá thấp nhất lấy từ bảng giá trong database", async () => {
    const summaries = await getSportSummaries()
    expect(summaries.map((s) => s.code)).toEqual(["BADMINTON", "TENNIS", "PICKLEBALL"])
    for (const s of summaries) {
      // Các môn trong seed không có giá riêng nào rẻ hơn giá chung, nên giá thấp nhất của môn
      // chính là giá mỗi giờ nhỏ nhất trong mọi dòng giá của môn đó.
      const min = await db.priceRule.aggregate({ where: { sport: s.code }, _min: { pricePerHour: true } })
      expect(s.priceFrom, s.code).toBe(min._min.pricePerHour)
    }
  })

  it("chi tiết sân có bảng giá đúng các loại ngày đang cấu hình trong database", async () => {
    const [first] = await getCourtCards()
    const detail = await getCourtDetail(first.id)
    expect(detail?.name).toBe(first.name)
    for (const dayType of ["WEEKDAY", "WEEKEND", "HOLIDAY"] as const) {
      const count = await db.priceRule.count({
        where: { sport: first.sport, dayType, OR: [{ courtId: null }, { courtId: first.id }] },
      })
      expect(detail!.priceTable[dayType].length > 0, dayType).toBe(count > 0)
    }
  })

  it("id không hợp lệ hoặc không tồn tại thì trả về null, không lỗi", async () => {
    expect(await getCourtDetail("abc")).toBeNull()
    expect(await getCourtDetail("00000000-0000-0000-0000-000000000000")).toBeNull()
    expect(await getCourtReviews("abc")).toEqual([])
  })

  it("đánh giá chỉ hiện tên rút gọn của người viết", async () => {
    const cards = await getCourtCards()
    const reviewed = cards.find((c) => c.rating.count > 0)
    if (!reviewed) return // seed không có đánh giá thì bỏ qua
    const reviews = await getCourtReviews(reviewed.id)
    expect(reviews.length).toBeGreaterThan(0)
    for (const r of reviews) {
      expect(r.authorName.split(" ").length).toBeLessThanOrEqual(2)
      expect(r.rating).toBeGreaterThanOrEqual(1)
      expect(r.rating).toBeLessThanOrEqual(5)
    }
  })
})
