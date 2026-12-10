import { ChevronLeft, ChevronRight } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { ReviewVisibilityButton } from "@/components/admin/review-visibility-button"
import { Stars } from "@/components/courts/rating"
import { Button } from "@/components/ui/button"
import {
  ADMIN_REVIEWS_PAGE_SIZE,
  listAdminReviews,
  parseReviewFilter,
  type ReviewFilter,
} from "@/lib/admin-reviews"
import { parsePage } from "@/lib/booking-history"
import { requireAdmin } from "@/lib/session"
import { sportByCode } from "@/lib/sports"
import { formatVnDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Đánh giá" }

const FILTERS: { value: ReviewFilter; label: string }[] = [
  { value: "tat-ca", label: "Tất cả" },
  { value: "thap", label: "1–2 sao" },
  { value: "dang-an", label: "Đang ẩn" },
]

export default function AdminReviewsPage({ searchParams }: PageProps<"/admin/danh-gia">) {
  return (
    <>
      <AdminPageHeader
        title="Đánh giá"
        description="Ẩn đánh giá vi phạm (spam, xúc phạm). Đánh giá bị ẩn không hiện ở trang sân và không tính vào điểm trung bình."
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
        <Reviews searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function Reviews({
  searchParams,
}: {
  searchParams: PageProps<"/admin/danh-gia">["searchParams"]
}) {
  await requireAdmin("/admin/danh-gia")
  const params = await searchParams
  const filter = parseReviewFilter(params.loc)
  const page = parsePage(params.trang)
  const { total, rows } = await listAdminReviews(filter, page)
  const pages = Math.max(1, Math.ceil(total / ADMIN_REVIEWS_PAGE_SIZE))
  const href = (f: ReviewFilter, p = 1) => {
    const q = new URLSearchParams()
    if (f !== "tat-ca") q.set("loc", f)
    if (p > 1) q.set("trang", String(p))
    const s = q.toString()
    return `/admin/danh-gia${s ? `?${s}` : ""}`
  }

  return (
    <div className="space-y-4">
      <nav aria-label="Lọc đánh giá" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={href(f.value)}
            aria-current={f.value === filter ? "page" : undefined}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm font-medium",
              f.value === filter
                ? "border-foreground bg-foreground text-background"
                : "hover:bg-muted"
            )}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="rounded-3xl border border-dashed p-10 text-center text-muted-foreground">
          Không có đánh giá nào.
        </p>
      ) : (
        <ul className="divide-y rounded-3xl border bg-card">
          {rows.map((r) => (
            <li key={r.id} className={cn("space-y-2 px-5 py-4", r.isHidden && "bg-muted/50")}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Stars value={r.rating} />
                <span className="font-medium">{r.user.name}</span>
                <span className="text-sm text-muted-foreground">{r.user.email}</span>
                {r.isHidden && (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                    Đang ẩn
                  </span>
                )}
                <span className="ml-auto">
                  <ReviewVisibilityButton id={r.id} isHidden={r.isHidden} />
                </span>
              </div>
              <p className={cn("text-sm", !r.comment && "text-muted-foreground italic")}>
                {r.comment || "Không có nhận xét."}
              </p>
              <p className="text-xs text-muted-foreground">
                <Link href={`/san/${r.court.id}`} className="hover:underline">
                  {r.court.name} · {sportByCode(r.court.sport).name}
                </Link>{" "}
                · Đơn <span className="font-mono">{r.booking.code}</span> ·{" "}
                {formatVnDate(r.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label="Phân trang" className="flex items-center justify-center gap-3">
          <Button asChild variant="outline" size="sm" aria-disabled={page <= 1}>
            <Link
              href={href(filter, page - 1)}
              className={cn(page <= 1 && "pointer-events-none opacity-50")}
            >
              <ChevronLeft data-icon="inline-start" /> Trước
            </Link>
          </Button>
          <span className="text-sm tabular-nums">
            Trang {page}/{pages}
          </span>
          <Button asChild variant="outline" size="sm" aria-disabled={page >= pages}>
            <Link
              href={href(filter, page + 1)}
              className={cn(page >= pages && "pointer-events-none opacity-50")}
            >
              Sau <ChevronRight data-icon="inline-end" />
            </Link>
          </Button>
        </nav>
      )}
    </div>
  )
}
