// Lịch sử đặt sân của khách: 3 tab (Sắp tới, Đã qua, Đã hủy/hoàn tiền), phân trang.
// Tab và trang nằm trên URL: ?tab=da-qua&trang=2
import { CalendarX2, ChevronLeft, ChevronRight, Star } from "lucide-react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"
import { Suspense } from "react"

import { BookingStatusBadge } from "@/components/booking/booking-status-badge"
import { PaymentOptions } from "@/components/booking/payment-options"
import { ReviewDialog } from "@/components/booking/review-dialog"
import { SportIcon } from "@/components/sport-icon"
import { Button } from "@/components/ui/button"
import {
  BOOKING_TABS,
  type BookingTab,
  canCustomerCancel,
  parseBookingTab,
  parsePage,
} from "@/lib/booking-history"
import { effectiveStatus } from "@/lib/booking-status"
import { formatVnd } from "@/lib/format"
import { paymentMethods } from "@/lib/payment-methods"
import { reviewEligibility } from "@/lib/review-rules"
import { requireUser } from "@/lib/session"
import { sportByCode } from "@/lib/sports"
import {
  dayOfWeekOfDateKey,
  formatVnDate,
  formatVnTime,
  toVnDateKey,
  vnWeekdayName,
} from "@/lib/time"
import { listUserBookings } from "@/lib/user-bookings"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Lịch sử đặt sân" }

export default function BookingHistoryPage({ searchParams }: PageProps<"/tai-khoan/don-dat">) {
  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 md:py-14">
      <h1 className="mb-6 text-5xl font-bold uppercase italic">Đơn đặt của tôi</h1>
      <Suspense fallback={<ListSkeleton />}>
        <BookingHistory searchParams={searchParams} />
      </Suspense>
    </section>
  )
}

const EMPTY_TEXT: Record<BookingTab, string> = {
  "sap-toi": "Bạn chưa có lượt đặt sân nào sắp tới.",
  "da-qua": "Chưa có lượt chơi nào đã qua.",
  "da-huy": "Không có đơn nào bị hủy hay hết hạn.",
}

const tabHref = (tab: BookingTab, page = 1) =>
  `/tai-khoan/don-dat?tab=${tab}${page > 1 ? `&trang=${page}` : ""}`

async function BookingHistory({
  searchParams,
}: {
  searchParams: PageProps<"/tai-khoan/don-dat">["searchParams"]
}) {
  const raw = await searchParams
  const tab = parseBookingTab(raw.tab)
  const user = await requireUser(tabHref(tab, parsePage(raw.trang)))
  await io()
  const now = new Date()
  const methods = paymentMethods()
  const { bookings, page, pageCount, counts } = await listUserBookings({
    userId: user.id,
    tab,
    page: parsePage(raw.trang),
    now,
  })

  return (
    <div className="space-y-6">
      <nav aria-label="Lọc đơn" className="flex gap-2 overflow-x-auto pb-1">
        {BOOKING_TABS.map((t) => {
          const active = t.slug === tab
          return (
            <Link
              key={t.slug}
              href={tabHref(t.slug)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                active
                  ? "border-foreground bg-foreground text-background"
                  : "bg-card hover:border-primary/40"
              )}
            >
              {t.label}
              <span
                className={cn(
                  "rounded-full px-2 text-xs tabular-nums",
                  active ? "bg-background/20" : "bg-muted text-muted-foreground"
                )}
              >
                {counts[t.slug]}
              </span>
            </Link>
          )
        })}
      </nav>

      {bookings.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed p-10 text-center text-muted-foreground">
          <CalendarX2 className="size-10" />
          <p>{EMPTY_TEXT[tab]}</p>
          <Button asChild>
            <Link href="/dat-san">Đặt sân ngay</Link>
          </Button>
        </div>
      ) : (
        <ul className="space-y-3">
          {bookings.map((booking) => {
            const status = effectiveStatus(booking, now)
            const sport = sportByCode(booking.court.sport)
            const dateKey = toVnDateKey(booking.startAt)
            const detailHref = `/tai-khoan/don-dat/${booking.code}`
            return (
              <li
                key={booking.id}
                className="flex flex-col gap-4 rounded-3xl border bg-card p-5 sm:flex-row sm:items-center"
              >
                <Link href={detailHref} className="group flex flex-1 items-start gap-4">
                  <span
                    className={cn(
                      "grid size-12 shrink-0 place-items-center rounded-2xl",
                      sport.softBgClass
                    )}
                  >
                    <SportIcon sport={sport.slug} className={cn("size-6", sport.colorClass)} />
                  </span>
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold group-hover:underline">
                        {booking.court.name} · {sport.name}
                      </span>
                      <BookingStatusBadge status={status} />
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {vnWeekdayName(dayOfWeekOfDateKey(dateKey))} {formatVnDate(booking.startAt)} ·{" "}
                      {formatVnTime(booking.startAt)}–{formatVnTime(booking.endAt)}
                    </span>
                    <span className="block text-sm">
                      <span className="font-mono text-muted-foreground">{booking.code}</span> ·{" "}
                      <span className="font-semibold">{formatVnd(booking.totalPrice)}</span>
                    </span>
                  </span>
                </Link>
                <div className="flex shrink-0 flex-col gap-2 sm:w-40">
                  {reviewEligibility(
                    { status, endAt: booking.endAt, hasReview: booking.review !== null },
                    now
                  ).ok ? (
                    <ReviewDialog
                      bookingCode={booking.code}
                      summary={`${booking.court.name} · ${sport.name}, ${formatVnTime(booking.startAt)}–${formatVnTime(booking.endAt)} ${formatVnDate(booking.startAt)}`}
                    />
                  ) : booking.review ? (
                    <Button asChild variant="outline" className="w-full">
                      <Link
                        href={detailHref}
                        aria-label={`Đã đánh giá ${booking.review.rating} sao, xem chi tiết`}
                      >
                        <Star className="fill-amber-400 text-amber-400" data-icon="inline-start" />
                        Đã đánh giá {booking.review.rating}/5
                      </Link>
                    </Button>
                  ) : status === "PENDING_PAYMENT" ? (
                    <PaymentOptions bookingCode={booking.code} methods={methods} size="default" />
                  ) : (
                    <Button asChild variant="outline" size="default" className="w-full">
                      <Link href={detailHref}>
                        {canCustomerCancel({ status, startAt: booking.startAt }, now)
                          ? "Xem / Hủy đơn"
                          : "Xem chi tiết"}
                      </Link>
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {pageCount > 1 && (
        <nav aria-label="Phân trang" className="flex items-center justify-between gap-4">
          <Button asChild variant="outline" aria-disabled={page <= 1}>
            <Link
              href={tabHref(tab, page - 1)}
              className={cn(page <= 1 && "pointer-events-none opacity-50")}
              tabIndex={page <= 1 ? -1 : undefined}
            >
              <ChevronLeft data-icon="inline-start" /> Trước
            </Link>
          </Button>
          <span className="text-sm text-muted-foreground">
            Trang {page}/{pageCount}
          </span>
          <Button asChild variant="outline" aria-disabled={page >= pageCount}>
            <Link
              href={tabHref(tab, page + 1)}
              className={cn(page >= pageCount && "pointer-events-none opacity-50")}
              tabIndex={page >= pageCount ? -1 : undefined}
            >
              Sau <ChevronRight data-icon="inline-end" />
            </Link>
          </Button>
        </nav>
      )}
    </div>
  )
}

function ListSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      <div className="h-10 w-80 animate-pulse rounded-full bg-muted" />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-28 animate-pulse rounded-3xl bg-muted" />
      ))}
    </div>
  )
}
