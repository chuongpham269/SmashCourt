// Xác nhận đặt sân: hiện lại lựa chọn, chi tiết giá, chính sách hủy. Bấm "Thanh toán" thì tạo đơn
// giữ chỗ 15 phút (createBookingAction) rồi sang trang chi tiết đơn.
import { AlertTriangle, ArrowLeft, Clock, ShieldCheck } from "lucide-react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"
import { Suspense } from "react"

import { ConfirmBookingForm } from "@/components/booking/confirm-booking-form"
import { Button } from "@/components/ui/button"
import { isTooSoon } from "@/lib/availability"
import { CANCEL_BEFORE_HOURS, PAYMENT_HOLD_MINUTES } from "@/lib/booking-rules"
import { bookingSearchUrl, parseBookingSearchParams } from "@/lib/booking-search-params"
import { canCancelAt, cancelDeadline } from "@/lib/booking-validation"
import { formatVnd } from "@/lib/format"
import { getPriceQuote } from "@/lib/price-quote"
import { quoteLines } from "@/lib/pricing"
import { requireUser } from "@/lib/session"
import { sportByCode, type SportSlug } from "@/lib/sports"
import {
  dayOfWeekOfDateKey,
  formatMinuteOfDay,
  formatVnDate,
  formatVnTime,
  toVnDateKey,
  vnDateTime,
  vnWeekdayName,
} from "@/lib/time"

export const metadata: Metadata = { title: "Xác nhận đặt sân" }

export default function ConfirmBookingPage({ searchParams }: PageProps<"/dat-san/xac-nhan">) {
  return (
    <section className="mx-auto w-full max-w-xl px-4 py-10 sm:px-6 md:py-16">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
        <ConfirmContent searchParams={searchParams} />
      </Suspense>
    </section>
  )
}

const DAY_TYPE_NOTE = { WEEKDAY: "", WEEKEND: " (giá cuối tuần)", HOLIDAY: " (giá ngày lễ)" }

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

  // Phụ thuộc giờ hiện tại: luôn render lúc có request.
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
  const startAt = vnDateTime(state.date, quote.startMinute)
  const cancellable = canCancelAt(startAt, now)
  const deadline = cancelDeadline(startAt)
  const back = backHref(sport.slug)

  return (
    <div className="space-y-6">
      <Link
        href={back}
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Đổi giờ khác
      </Link>
      <h1 className="text-4xl font-bold uppercase italic sm:text-5xl">Xác nhận đặt sân</h1>

      <div className="rounded-3xl border bg-card p-6">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3">
          <dt className="text-muted-foreground">Sân</dt>
          <dd className="font-semibold">
            {court.name} · {sport.name}
          </dd>
          <dt className="text-muted-foreground">Ngày</dt>
          <dd className="font-semibold">
            {vnWeekdayName(dayOfWeekOfDateKey(state.date))} {day}/{month}
            <span className="font-normal text-muted-foreground">
              {DAY_TYPE_NOTE[quote.dayType]}
            </span>
          </dd>
          <dt className="text-muted-foreground">Giờ</dt>
          <dd className="font-semibold">
            {formatMinuteOfDay(quote.startMinute)}–{formatMinuteOfDay(quote.endMinute)}
          </dd>
        </dl>

        <div className="my-5 border-t" />

        <h2 className="mb-3 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          Chi tiết giá
        </h2>
        <ul className="space-y-2 text-sm">
          {quoteLines(quote).map((line) => (
            <li key={line.startMinute} className="flex justify-between gap-4">
              <span>
                {formatMinuteOfDay(line.startMinute)}–{formatMinuteOfDay(line.endMinute)}
                <span className="text-muted-foreground"> · {formatVnd(line.pricePerHour)}/giờ</span>
              </span>
              <span className="font-medium tabular-nums">{formatVnd(line.amount)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-baseline justify-between border-t pt-4">
          <span className="font-semibold">Tổng cộng</span>
          <span className="font-heading text-3xl font-bold">{formatVnd(quote.total)}</span>
        </div>
      </div>

      <section className="space-y-3 rounded-3xl border bg-card p-6 text-sm">
        <h2 className="font-semibold">Chính sách đặt sân và hủy sân</h2>
        <p className="flex gap-2">
          <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          Sau khi bấm “Thanh toán”, sân được giữ cho bạn {PAYMENT_HOLD_MINUTES} phút. Quá thời gian
          này chưa thanh toán thì đơn tự hủy và sân được nhả cho người khác.
        </p>
        <p className="flex gap-2">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          Thanh toán 100% online. Bạn chỉ được hủy đơn khi còn ít nhất {CANCEL_BEFORE_HOURS} giờ
          trước giờ chơi; tiền được sân hoàn lại thủ công.
        </p>
        {cancellable ? (
          <p className="rounded-2xl bg-muted p-3">
            Đơn này hủy được đến trước{" "}
            <strong>
              {formatVnTime(deadline)} ngày {formatVnDate(deadline)}
            </strong>
            .
          </p>
        ) : (
          <p
            role="note"
            className="flex gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 font-medium text-amber-900 dark:text-amber-200"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            Đơn này bắt đầu trong vòng {CANCEL_BEFORE_HOURS} giờ tới nên sẽ KHÔNG hủy được sau khi
            thanh toán.
          </p>
        )}
      </section>

      <ConfirmBookingForm
        courtId={court.id}
        date={state.date}
        start={formatMinuteOfDay(quote.startMinute)}
        end={formatMinuteOfDay(quote.endMinute)}
        backHref={back}
      />
    </div>
  )
}
