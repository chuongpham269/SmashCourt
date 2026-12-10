// Đánh giá cho admin: xem tất cả, ẩn/hiện (không xóa để còn lịch sử). Ghi AuditLog.
import "server-only"

import { writeAuditLog } from "@/lib/audit"
import { db } from "@/lib/db"

export const ADMIN_REVIEWS_PAGE_SIZE = 20
export type ReviewFilter = "tat-ca" | "dang-an" | "thap"

export function parseReviewFilter(value: unknown): ReviewFilter {
  return value === "dang-an" || value === "thap" ? value : "tat-ca"
}

const whereOf = (filter: ReviewFilter) =>
  filter === "dang-an" ? { isHidden: true } : filter === "thap" ? { rating: { lte: 2 } } : {}

export async function listAdminReviews(filter: ReviewFilter, page: number) {
  const where = whereOf(filter)
  const [total, rows] = await Promise.all([
    db.review.count({ where }),
    db.review.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * ADMIN_REVIEWS_PAGE_SIZE,
      take: ADMIN_REVIEWS_PAGE_SIZE,
      include: {
        court: { select: { id: true, name: true, sport: true } },
        user: { select: { name: true, email: true } },
        booking: { select: { code: true } },
      },
    }),
  ])
  return { total, rows }
}

export async function setReviewHidden(
  id: string,
  isHidden: boolean,
  actorId: string
): Promise<{ ok: true; courtId: string } | { ok: false; message: string }> {
  const review = await db.review.findUnique({
    where: { id },
    select: { courtId: true, isHidden: true },
  })
  if (!review) return { ok: false, message: "Không tìm thấy đánh giá." }
  if (review.isHidden !== isHidden) {
    await db.review.update({ where: { id }, data: { isHidden } })
    await writeAuditLog({
      actorId,
      action: isHidden ? "review.hide" : "review.show",
      entityType: "review",
      entityId: id,
      before: { isHidden: review.isHidden },
      after: { isHidden },
    })
  }
  return { ok: true, courtId: review.courtId }
}
