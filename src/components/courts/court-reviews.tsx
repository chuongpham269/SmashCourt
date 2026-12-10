// Mục đánh giá ở trang chi tiết sân: điểm trung bình, phân bố sao, danh sách có phân trang
// (?trang=2). Đọc searchParams nên phải đặt trong <Suspense>; phần còn lại của trang vẫn dựng sẵn.
import { ChevronLeft, ChevronRight, Star } from "lucide-react"
import Link from "next/link"

import { Stars } from "@/components/courts/rating"
import { Button } from "@/components/ui/button"
import { parsePage } from "@/lib/booking-history"
import { getCourtReviewStats, getCourtReviewsPage } from "@/lib/courts"
import { formatRating } from "@/lib/format"
import { ratingDistribution } from "@/lib/review-rules"
import { formatVnDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export async function CourtReviews({
  courtId,
  searchParams,
}: {
  courtId: string
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const raw = await searchParams
  const [stats, { items, page, pageCount }] = await Promise.all([
    getCourtReviewStats(courtId),
    getCourtReviewsPage(courtId, parsePage(raw.trang)),
  ])
  const pageHref = (p: number) => `/san/${courtId}${p > 1 ? `?trang=${p}` : ""}#danh-gia`

  if (stats.count === 0) {
    return (
      <p className="rounded-3xl border border-dashed p-8 text-center text-muted-foreground">
        Sân chưa có đánh giá. Đặt sân và chia sẻ cảm nhận sau khi chơi nhé!
      </p>
    )
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[18rem_1fr] lg:items-start">
      <div className="space-y-4 rounded-3xl border bg-card p-6 lg:sticky lg:top-24">
        <div className="flex items-end gap-3">
          <span className="font-heading text-6xl leading-none font-bold">
            {formatRating(stats.average ?? 0)}
          </span>
          <div className="space-y-1 pb-1">
            <Stars value={stats.average ?? 0} />
            <p className="text-sm text-muted-foreground">{stats.count} đánh giá</p>
          </div>
        </div>
        <ul className="space-y-1.5" aria-label="Phân bố số sao">
          {ratingDistribution(stats.counts).map(({ star, count, percent }) => (
            <li key={star} className="flex items-center gap-2 text-sm">
              <span className="flex w-8 shrink-0 items-center gap-0.5 tabular-nums">
                {star}
                <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
              </span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                <span
                  className="block h-full rounded-full bg-amber-400"
                  style={{ width: `${percent}%` }}
                />
              </span>
              <span className="w-8 shrink-0 text-right text-muted-foreground tabular-nums">
                {count}
              </span>
              <span className="sr-only">
                {count} đánh giá {star} sao ({percent}%)
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-6">
        <ul className="grid gap-4">
          {items.map((review) => (
            <li key={review.id} className="space-y-2 rounded-3xl border bg-card p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{review.authorName}</span>
                <time className="text-xs text-muted-foreground">
                  {formatVnDate(review.createdAt)}
                </time>
              </div>
              <Stars value={review.rating} />
              {review.comment && (
                <p className="text-sm leading-relaxed whitespace-pre-line">{review.comment}</p>
              )}
            </li>
          ))}
        </ul>
        {pageCount > 1 && (
          <nav aria-label="Phân trang đánh giá" className="flex items-center justify-between gap-4">
            <Button asChild variant="outline" aria-disabled={page <= 1}>
              <Link
                href={pageHref(page - 1)}
                scroll={false}
                className={cn(page <= 1 && "pointer-events-none opacity-50")}
                tabIndex={page <= 1 ? -1 : undefined}
              >
                <ChevronLeft data-icon="inline-start" /> Mới hơn
              </Link>
            </Button>
            <span className="text-sm text-muted-foreground">
              Trang {page}/{pageCount}
            </span>
            <Button asChild variant="outline" aria-disabled={page >= pageCount}>
              <Link
                href={pageHref(page + 1)}
                scroll={false}
                className={cn(page >= pageCount && "pointer-events-none opacity-50")}
                tabIndex={page >= pageCount ? -1 : undefined}
              >
                Cũ hơn <ChevronRight data-icon="inline-end" />
              </Link>
            </Button>
          </nav>
        )}
      </div>
    </div>
  )
}

export function CourtReviewsSkeleton() {
  return <div className="h-64 animate-pulse rounded-3xl bg-muted" aria-hidden />
}
