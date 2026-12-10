// Chi tiết một đơn của khách: thông tin sân, giờ, giá, trạng thái thanh toán, lịch sử trạng thái;
// đồng hồ giữ chỗ và nút thanh toán (đơn chờ thanh toán); nút hủy (đơn đã thanh toán, còn ≥ 24 giờ).
import { ArrowLeft } from "lucide-react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { BookingStatusBadge } from "@/components/booking/booking-status-badge"
import { CancelBookingButton } from "@/components/booking/cancel-booking-button"
import { HoldCountdown } from "@/components/booking/hold-countdown"
import { PaymentOptions } from "@/components/booking/payment-options"
import { ReviewDialog } from "@/components/booking/review-dialog"
import { Stars } from "@/components/courts/rating"
import { Button } from "@/components/ui/button"
import { buildTimeline, canCustomerCancel } from "@/lib/booking-history"
import { effectiveStatus } from "@/lib/booking-status"
import { cancelDeadline } from "@/lib/booking-validation"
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
import { getBookingAuditRows, getUserBookingByCode } from "@/lib/user-bookings"
import { cn } from "@/lib/utils"
import { VNP_RESPONSE_MESSAGES } from "@/lib/vnpay"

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

const PAYMENT_STATUS: Record<string, { label: string; className: string }> = {
  PENDING: { label: "Đang chờ kết quả", className: "text-amber-700 dark:text-amber-300" },
  SUCCESS: { label: "Thành công", className: "text-primary" },
  FAILED: { label: "Không thành công", className: "text-destructive" },
}

const responseReason = (rawData: unknown) => {
  const code = (rawData as { vnp_ResponseCode?: string } | null)?.vnp_ResponseCode
  return code && code !== "00" ? VNP_RESPONSE_MESSAGES[code] : undefined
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
  const dateText = `${vnWeekdayName(dayOfWeekOfDateKey(dateKey))} ${formatVnDate(booking.startAt)}`
  const timeText = `${formatVnTime(booking.startAt)}–${formatVnTime(booking.endAt)}`
  const deadline = cancelDeadline(booking.startAt)
  const deadlineText = `${formatVnTime(deadline)} ngày ${formatVnDate(deadline)}`
  const lastResult = booking.payments.find((p) => p.status !== "PENDING")
  const canReview = reviewEligibility(
    { status, endAt: booking.endAt, hasReview: booking.review !== null },
    now
  ).ok
  const cancellable = canCustomerCancel({ status, startAt: booking.startAt }, now)
  const timeline = buildTimeline(
    await getBookingAuditRows(
      booking.id,
      booking.payments.map((p) => p.id)
    ),
    user.id
  )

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
        <BookingStatusBadge status={status} className="px-3 py-1 text-sm" />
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

      {status === "CANCELLED_REFUND_PENDING" && (
        <p className="rounded-3xl border bg-muted p-5 text-sm">
          Đơn đã hủy. Sân sẽ hoàn lại <strong>{formatVnd(booking.totalPrice)}</strong> cho bạn thủ
          công; khi hoàn xong, trạng thái chuyển sang “Đã hoàn tiền”.
        </p>
      )}

      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 rounded-3xl border bg-card p-6">
        <dt className="text-muted-foreground">Sân</dt>
        <dd className="font-semibold">
          <Link href={`/san/${booking.court.id}`} className="hover:underline">
            {booking.court.name} · {sport.name}
          </Link>
        </dd>
        <dt className="text-muted-foreground">Ngày</dt>
        <dd className="font-semibold">{dateText}</dd>
        <dt className="text-muted-foreground">Giờ</dt>
        <dd className="font-semibold">{timeText}</dd>
        <dt className="text-muted-foreground">Tổng tiền</dt>
        <dd className="font-heading text-3xl font-bold">{formatVnd(booking.totalPrice)}</dd>
      </dl>

      {status === "PENDING_PAYMENT" && (
        <div className="space-y-2">
          {lastResult?.status === "FAILED" && (
            <p
              role="status"
              className="rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              Lần thanh toán trước chưa thành công
              {responseReason(lastResult.rawData)
                ? `: ${responseReason(lastResult.rawData)}`
                : "."}{" "}
              Bạn có thể thử lại.
            </p>
          )}
          <PaymentOptions bookingCode={booking.code} methods={paymentMethods()} />
        </div>
      )}

      {status === "CONFIRMED" && (
        <div className="space-y-2">
          {cancellable ? (
            <>
              <CancelBookingButton
                bookingCode={booking.code}
                summary={`${booking.court.name} · ${timeText} ${dateText}`}
                amount={booking.totalPrice}
                deadlineText={deadlineText}
              />
              <p className="text-center text-sm text-muted-foreground">
                Hủy được đến trước {deadlineText}. Tiền được sân hoàn lại thủ công.
              </p>
            </>
          ) : (
            booking.endAt > now && (
              <p className="text-sm text-muted-foreground">
                Đơn bắt đầu trong vòng 24 giờ tới nên không hủy được.
              </p>
            )
          )}
        </div>
      )}

      {(booking.review || canReview) && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            Đánh giá của bạn
          </h2>
          {booking.review ? (
            <div className="space-y-2 rounded-3xl border bg-card p-5">
              <div className="flex items-center justify-between gap-2">
                <Stars value={booking.review.rating} />
                <time className="text-xs text-muted-foreground">
                  {formatVnDate(booking.review.createdAt)}
                </time>
              </div>
              {booking.review.comment && (
                <p className="text-sm leading-relaxed">{booking.review.comment}</p>
              )}
              {booking.review.isHidden && (
                <p className="text-xs text-muted-foreground">
                  Đánh giá này đã bị quản trị viên ẩn khỏi trang sân.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3 rounded-3xl border border-dashed p-5 text-center">
              <p className="text-sm text-muted-foreground">
                Bạn đã chơi xong. Chia sẻ cảm nhận để giúp người chơi khác chọn sân nhé!
              </p>
              <ReviewDialog
                bookingCode={booking.code}
                summary={`${booking.court.name} · ${sport.name}, ${timeText} ${dateText}`}
              />
            </div>
          )}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          Thanh toán
        </h2>
        {booking.payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">Chưa có giao dịch nào.</p>
        ) : (
          <ul className="divide-y rounded-3xl border bg-card">
            {booking.payments.map((payment) => {
              const info = PAYMENT_STATUS[payment.status]
              const reason =
                payment.status === "FAILED" ? responseReason(payment.rawData) : undefined
              return (
                <li
                  key={payment.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm"
                >
                  <span>
                    <span className="font-medium">
                      {payment.provider === "VNPAY" ? "VNPay" : "Tiền mặt"} ·{" "}
                      {formatVnd(payment.amount)}
                    </span>
                    <span className="block text-muted-foreground">
                      {formatVnTime(payment.paidAt ?? payment.createdAt)}{" "}
                      {formatVnDate(payment.paidAt ?? payment.createdAt)}
                      {payment.providerTxnNo && ` · Mã GD ${payment.providerTxnNo}`}
                      {reason && ` · ${reason}`}
                    </span>
                  </span>
                  <span className={cn("font-semibold", info.className)}>{info.label}</span>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {timeline.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            Lịch sử trạng thái
          </h2>
          <ol className="relative space-y-4 border-l pl-6">
            {timeline.map((entry, index) => (
              <li key={index} className="relative">
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-1.5 -left-[1.95rem] size-3 rounded-full border-2 border-background",
                    index === timeline.length - 1 ? "bg-primary" : "bg-muted-foreground/40"
                  )}
                />
                <p className="font-medium">{entry.label}</p>
                <p className="text-sm text-muted-foreground">
                  {formatVnTime(entry.at)} {formatVnDate(entry.at)}
                  {entry.detail && ` · ${entry.detail}`}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  )
}
