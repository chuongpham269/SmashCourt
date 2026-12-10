// Chi tiết một đơn của khách: thông tin đơn, đồng hồ giữ chỗ 15 phút và nút thanh toán VNPay.
import { ArrowLeft } from "lucide-react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { HoldCountdown } from "@/components/booking/hold-countdown"
import { PayButton } from "@/components/booking/pay-button"
import { Button } from "@/components/ui/button"
import { canCancelAt, cancelDeadline } from "@/lib/booking-validation"
import {
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_TONE,
  effectiveStatus,
  type StatusTone,
} from "@/lib/booking-status"
import { formatVnd } from "@/lib/format"
import { requireUser } from "@/lib/session"
import { sportByCode } from "@/lib/sports"
import {
  formatVnDate,
  formatVnTime,
  toVnDateKey,
  dayOfWeekOfDateKey,
  vnWeekdayName,
} from "@/lib/time"
import { getUserBookingByCode } from "@/lib/user-bookings"
import { VNP_RESPONSE_MESSAGES } from "@/lib/vnpay"
import { cn } from "@/lib/utils"

export async function generateMetadata({
  params,
}: PageProps<"/tai-khoan/don-dat/[code]">): Promise<Metadata> {
  const { code } = await params
  return { title: `Đơn ${code.toUpperCase()}` }
}

export default function BookingDetailPage({ params }: PageProps<"/tai-khoan/don-dat/[code]">) {
  return (
    <section className="mx-auto w-full max-w-xl px-4 py-10 sm:px-6 md:py-16">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
        <BookingDetail params={params} />
      </Suspense>
    </section>
  )
}

const TONE_CLASS: Record<StatusTone, string> = {
  warning: "bg-amber-500/15 text-amber-900 dark:text-amber-200",
  success: "bg-primary/15 text-primary",
  muted: "bg-muted text-muted-foreground",
  danger: "bg-destructive/15 text-destructive",
}

async function BookingDetail({
  params,
}: {
  params: PageProps<"/tai-khoan/don-dat/[code]">["params"]
}) {
  const { code } = await params
  const user = await requireUser(`/tai-khoan/don-dat/${encodeURIComponent(code)}`)
  const booking = await getUserBookingByCode(user.id, code)
  if (!booking) notFound()

  await io()
  const now = new Date()
  const status = effectiveStatus(booking, now)
  const sport = sportByCode(booking.court.sport)
  const dateKey = toVnDateKey(booking.startAt)
  const deadline = cancelDeadline(booking.startAt)
  const lastPayment = booking.payments[0]
  const responseCode = (lastPayment?.rawData as { vnp_ResponseCode?: string } | null)
    ?.vnp_ResponseCode
  const lastPaymentReason = responseCode ? VNP_RESPONSE_MESSAGES[responseCode] : undefined

  return (
    <div className="space-y-6">
      <Link
        href="/tai-khoan/don-dat"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Đơn đặt của tôi
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Mã đơn</p>
          <h1 className="font-heading text-4xl font-bold tracking-wider">{booking.code}</h1>
        </div>
        <span
          className={cn(
            "rounded-full px-3 py-1 text-sm font-semibold",
            TONE_CLASS[BOOKING_STATUS_TONE[status]]
          )}
        >
          {BOOKING_STATUS_LABEL[status]}
        </span>
      </div>

      {status === "PENDING_PAYMENT" && booking.expiresAt && (
        <HoldCountdown expiresAt={booking.expiresAt.toISOString()} />
      )}

      {status === "EXPIRED" && (
        <div className="space-y-3 rounded-3xl border bg-muted p-6 text-center">
          <p className="font-medium">Đơn đã hết thời gian giữ chỗ và sân đã được nhả.</p>
          <Button asChild>
            <Link href={`/dat-san?san=${booking.courtId}&ngay=${dateKey}`}>Đặt lại</Link>
          </Button>
        </div>
      )}

      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 rounded-3xl border bg-card p-6">
        <dt className="text-muted-foreground">Sân</dt>
        <dd className="font-semibold">
          {booking.court.name} · {sport.name}
        </dd>
        <dt className="text-muted-foreground">Ngày</dt>
        <dd className="font-semibold">
          {vnWeekdayName(dayOfWeekOfDateKey(dateKey))} {formatVnDate(booking.startAt)}
        </dd>
        <dt className="text-muted-foreground">Giờ</dt>
        <dd className="font-semibold">
          {formatVnTime(booking.startAt)}–{formatVnTime(booking.endAt)}
        </dd>
        <dt className="text-muted-foreground">Tổng tiền</dt>
        <dd className="font-heading text-3xl font-bold">{formatVnd(booking.totalPrice)}</dd>
      </dl>

      {status === "PENDING_PAYMENT" && (
        <div className="space-y-2">
          {lastPayment?.status === "FAILED" && (
            <p
              role="status"
              className="rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              Lần thanh toán trước chưa thành công
              {lastPaymentReason ? `: ${lastPaymentReason}` : "."} Bạn có thể thử lại.
            </p>
          )}
          <PayButton bookingCode={booking.code} />
        </div>
      )}

      {(status === "PENDING_PAYMENT" || status === "CONFIRMED") && (
        <p className="text-sm text-muted-foreground">
          {canCancelAt(booking.startAt, now)
            ? `Có thể hủy đơn đến trước ${formatVnTime(deadline)} ngày ${formatVnDate(deadline)}.`
            : "Đơn bắt đầu trong vòng 24 giờ tới nên không hủy được."}
        </p>
      )}
    </div>
  )
}
