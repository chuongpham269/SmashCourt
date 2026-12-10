// Bước xác nhận đặt sân. Bước 7 chỉ kiểm tra đăng nhập và hiện lại đúng lựa chọn của khách;
// tạo đơn và giữ chỗ 15 phút làm ở bước 8.
import { ArrowLeft } from "lucide-react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"
import { Suspense } from "react"

import { Button } from "@/components/ui/button"
import { isTooSoon } from "@/lib/availability"
import { bookingSearchUrl, parseBookingSearchParams } from "@/lib/booking-search-params"
import { formatVnd } from "@/lib/format"
import { getPriceQuote } from "@/lib/price-quote"
import { requireUser } from "@/lib/session"
import { sportByCode, type SportSlug } from "@/lib/sports"
import {
  dayOfWeekOfDateKey,
  formatMinuteOfDay,
  toVnDateKey,
  vnDateTime,
  vnWeekdayName,
} from "@/lib/time"

export const metadata: Metadata = { title: "Xác nhận đặt sân" }

export default function ConfirmBookingPage({ searchParams }: PageProps<"/dat-san/xac-nhan">) {
  return (
    <section className="mx-auto w-full max-w-xl px-4 py-10 sm:px-6 md:py-16">
      <Suspense fallback={<div className="h-72 animate-pulse rounded-3xl bg-muted" />}>
        <ConfirmContent searchParams={searchParams} />
      </Suspense>
    </section>
  )
}

async function ConfirmContent({
  searchParams,
}: {
  searchParams: PageProps<"/dat-san/xac-nhan">["searchParams"]
}) {
  const raw = await searchParams
  const query = new URLSearchParams(
    Object.entries(raw).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []))
  ).toString()
  // Chưa đăng nhập thì sang trang đăng nhập, xong quay lại đúng trang này với đúng lựa chọn.
  await requireUser(`/dat-san/xac-nhan?${query}`)

  // Lịch phụ thuộc giờ hiện tại: luôn render lúc có request.
  await io()
  const now = new Date()
  const state = parseBookingSearchParams(raw, now)
  const backHref = (sport: SportSlug) => bookingSearchUrl({ ...state, sport }, toVnDateKey(now))

  const valid =
    state.courtId !== null &&
    state.start !== null &&
    state.end !== null &&
    raw.ngay === state.date &&
    !isTooSoon(state.date, state.start, now)
  const result = valid
    ? await getPriceQuote({
        courtId: state.courtId!,
        startAt: vnDateTime(state.date, state.start!),
        endAt: vnDateTime(state.date, state.end!),
      })
    : null

  if (!result?.ok) {
    return (
      <div className="space-y-6 text-center">
        <h1 className="text-4xl font-bold uppercase italic">Lựa chọn không còn hợp lệ</h1>
        <p className="text-muted-foreground">
          {result && !result.ok
            ? result.message
            : "Khung giờ đã qua hạn đặt hoặc đường dẫn bị thiếu thông tin. Vui lòng chọn lại."}
        </p>
        <Button asChild size="lg">
          <Link href="/dat-san">Chọn lại giờ</Link>
        </Button>
      </div>
    )
  }

  const { quote, court } = result
  const sport = sportByCode(court.sport)
  const [, month, day] = state.date.split("-")

  return (
    <div className="space-y-6">
      <Link
        href={backHref(sport.slug)}
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Đổi giờ khác
      </Link>
      <h1 className="text-4xl font-bold uppercase italic sm:text-5xl">Xác nhận đặt sân</h1>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 rounded-3xl border bg-card p-6">
        <dt className="text-muted-foreground">Sân</dt>
        <dd className="font-semibold">
          {court.name} · {sport.name}
        </dd>
        <dt className="text-muted-foreground">Ngày</dt>
        <dd className="font-semibold">
          {vnWeekdayName(dayOfWeekOfDateKey(state.date))} {day}/{month}
        </dd>
        <dt className="text-muted-foreground">Giờ</dt>
        <dd className="font-semibold">
          {formatMinuteOfDay(quote.startMinute)}–{formatMinuteOfDay(quote.endMinute)}
        </dd>
        <dt className="text-muted-foreground">Tạm tính</dt>
        <dd className="font-heading text-3xl font-bold">{formatVnd(quote.total)}</dd>
      </dl>
      <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
        Tạo đơn, giữ chỗ 15 phút và thanh toán sẽ có ở bước tiếp theo (bước 8).
      </p>
      <Button size="lg" className="h-12 w-full text-base" disabled>
        Giữ chỗ và thanh toán
      </Button>
    </div>
  )
}
