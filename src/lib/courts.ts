// Truy vấn dữ liệu sân cho các trang công khai (trang chủ, /san, /san/[id]).
//
// Dữ liệu sân, giá và đánh giá ít thay đổi nên được cache ("use cache", sống vài giờ) và gắn tag.
// Khi admin sửa sân/giá (bước 15) hoặc khách gửi đánh giá (bước 11) thì gọi revalidateTag với
// COURTS_TAG hoặc courtReviewsTag(id) để trang cập nhật ngay.
import "server-only"

import { cacheLife, cacheTag } from "next/cache"

import { db } from "@/lib/db"
import { publicDisplayName } from "@/lib/format"
import { buildPriceTable, minPricePerHour, type PriceTable } from "@/lib/price-table"
import { sports, type SportCode } from "@/lib/sports"

export const COURTS_TAG = "courts"
export const courtReviewsTag = (courtId: string) => `court-reviews:${courtId}`

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Id trên URL phải là UUID; chuỗi khác thì coi như không tồn tại (tránh lỗi truy vấn). */
export function isCourtId(value: string): boolean {
  return UUID_RE.test(value)
}

export type RatingSummary = { average: number | null; count: number }

export type CourtCard = {
  id: string
  name: string
  sport: SportCode
  surface: string
  indoor: boolean
  image: string | null
  priceFrom: number | null
  rating: RatingSummary
}

export type CourtDetail = Omit<CourtCard, "image"> & {
  description: string
  images: string[]
  amenities: string[]
  priceTable: PriceTable
}

export type CourtReview = {
  id: string
  rating: number
  comment: string
  authorName: string
  createdAt: Date
}

export type SportSummary = {
  code: SportCode
  courtCount: number
  priceFrom: number | null
}

async function ratingsByCourt(courtIds?: string[]): Promise<Map<string, RatingSummary>> {
  const rows = await db.review.groupBy({
    by: ["courtId"],
    where: { isHidden: false, ...(courtIds ? { courtId: { in: courtIds } } : {}) },
    _avg: { rating: true },
    _count: { _all: true },
  })
  return new Map(
    rows.map((r) => [r.courtId, { average: r._avg.rating, count: r._count._all } as RatingSummary])
  )
}

const NO_RATING: RatingSummary = { average: null, count: 0 }

/** Mọi sân đang hoạt động, sắp theo môn rồi thứ tự hiển thị. */
export async function getCourtCards(): Promise<CourtCard[]> {
  "use cache"
  cacheLife("hours")
  cacheTag(COURTS_TAG)

  const [courts, rules, ratings] = await Promise.all([
    db.court.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    db.priceRule.findMany(),
    ratingsByCourt(),
  ])

  const sportOrder = sports.map((s) => s.code)
  return courts
    .sort((a, b) => sportOrder.indexOf(a.sport) - sportOrder.indexOf(b.sport))
    .map((court) => ({
      id: court.id,
      name: court.name,
      sport: court.sport,
      surface: court.surface,
      indoor: court.indoor,
      image: court.images[0] ?? null,
      priceFrom: minPricePerHour(buildPriceTable(rules, court)),
      rating: ratings.get(court.id) ?? NO_RATING,
    }))
}

/** Số sân và giá thấp nhất của từng môn (cho trang chủ). */
export async function getSportSummaries(): Promise<SportSummary[]> {
  const cards = await getCourtCards()
  return sports.map(({ code }) => {
    const ofSport = cards.filter((c) => c.sport === code)
    const prices = ofSport.map((c) => c.priceFrom).filter((p): p is number => p !== null)
    return {
      code,
      courtCount: ofSport.length,
      priceFrom: prices.length > 0 ? Math.min(...prices) : null,
    }
  })
}

/** Chi tiết một sân đang hoạt động; null nếu không có (hoặc đã ngừng hoạt động). */
export async function getCourtDetail(id: string): Promise<CourtDetail | null> {
  "use cache"
  cacheLife("hours")
  cacheTag(COURTS_TAG)

  if (!isCourtId(id)) return null
  const court = await db.court.findUnique({ where: { id } })
  if (!court || !court.isActive) return null

  const [rules, ratings] = await Promise.all([
    db.priceRule.findMany({
      where: { sport: court.sport, OR: [{ courtId: null }, { courtId: court.id }] },
    }),
    ratingsByCourt([court.id]),
  ])
  const priceTable = buildPriceTable(rules, court)

  return {
    id: court.id,
    name: court.name,
    sport: court.sport,
    surface: court.surface,
    indoor: court.indoor,
    description: court.description,
    images: court.images,
    amenities: court.amenities,
    priceTable,
    priceFrom: minPricePerHour(priceTable),
    rating: ratings.get(court.id) ?? NO_RATING,
  }
}

/** Đánh giá mới nhất của một sân (ẩn các đánh giá admin đã ẩn). */
export async function getCourtReviews(id: string, limit = 20): Promise<CourtReview[]> {
  "use cache"
  cacheLife("hours")
  cacheTag(COURTS_TAG, courtReviewsTag(id))

  if (!isCourtId(id)) return []
  const reviews = await db.review.findMany({
    where: { courtId: id, isHidden: false },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
      user: { select: { name: true } },
    },
  })
  return reviews.map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt,
    authorName: publicDisplayName(r.user.name),
  }))
}

export const REVIEWS_PAGE_SIZE = 10

export type CourtReviewStats = {
  average: number | null
  count: number
  /** Số đánh giá theo số sao 1..5. */
  counts: Record<1 | 2 | 3 | 4 | 5, number>
}

/** Điểm trung bình và phân bố sao của một sân (không tính đánh giá bị ẩn). */
export async function getCourtReviewStats(id: string): Promise<CourtReviewStats> {
  "use cache"
  cacheLife("hours")
  cacheTag(COURTS_TAG, courtReviewsTag(id))

  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  if (!isCourtId(id)) return { average: null, count: 0, counts }
  const rows = await db.review.groupBy({
    by: ["rating"],
    where: { courtId: id, isHidden: false },
    _count: { _all: true },
  })
  let count = 0
  let sum = 0
  for (const row of rows) {
    counts[row.rating as 1 | 2 | 3 | 4 | 5] = row._count._all
    count += row._count._all
    sum += row.rating * row._count._all
  }
  return { average: count > 0 ? sum / count : null, count, counts }
}

/** Một trang đánh giá của sân, mới nhất trước (không có đánh giá bị ẩn). */
export async function getCourtReviewsPage(
  id: string,
  page: number
): Promise<{ items: CourtReview[]; page: number; pageCount: number }> {
  "use cache"
  cacheLife("hours")
  cacheTag(COURTS_TAG, courtReviewsTag(id))

  if (!isCourtId(id)) return { items: [], page: 1, pageCount: 1 }
  const total = await db.review.count({ where: { courtId: id, isHidden: false } })
  const pageCount = Math.max(1, Math.ceil(total / REVIEWS_PAGE_SIZE))
  const current = Math.min(Math.max(1, page), pageCount)
  const reviews = await db.review.findMany({
    where: { courtId: id, isHidden: false },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (current - 1) * REVIEWS_PAGE_SIZE,
    take: REVIEWS_PAGE_SIZE,
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
      user: { select: { name: true } },
    },
  })
  return {
    items: reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      authorName: publicDisplayName(r.user.name),
    })),
    page: current,
    pageCount,
  }
}

/** Id các sân đang hoạt động, để dựng sẵn trang chi tiết lúc build. */
export async function getActiveCourtIds(): Promise<string[]> {
  "use cache"
  cacheLife("hours")
  cacheTag(COURTS_TAG)

  const courts = await db.court.findMany({ where: { isActive: true }, select: { id: true } })
  return courts.map((c) => c.id)
}
