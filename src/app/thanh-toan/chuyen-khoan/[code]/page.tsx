// Thanh toán bằng chuyển khoản: mã VietQR có sẵn số tiền và nội dung (mã đơn). Trang chỉ hiển thị
// và tự tải lại; đơn được xác nhận khi webhook SePay báo tiền về (src/lib/sepay.ts).
import { ArrowLeft, CheckCircle2, Clock } from "lucide-react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"
import { notFound } from "next/navigation"
import QRCode from "qrcode"
import { Suspense } from "react"

import { AutoRefresh } from "@/components/booking/auto-refresh"
import { CopyButton } from "@/components/booking/copy-button"
import { HoldCountdown } from "@/components/booking/hold-countdown"
import { Button } from "@/components/ui/button"
import { isBookingCode } from "@/lib/booking-code"
import { db } from "@/lib/db"
import { formatVnd } from "@/lib/format"
import { paymentMethods } from "@/lib/payment-methods"
import { requireUser } from "@/lib/session"
import { formatVnDate, formatVnTime } from "@/lib/time"
import { bankAccountFromEnv, buildVietQrPayload } from "@/lib/vietqr"

export const metadata: Metadata = { title: "Chuyển khoản", robots: { index: false } }

export default function BankTransferPage({ params }: PageProps<"/thanh-toan/chuyen-khoan/[code]">) {
  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 md:py-16">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
        <BankTransfer params={params} />
      </Suspense>
    </section>
  )
}

async function BankTransfer({
  params,
}: {
  params: PageProps<"/thanh-toan/chuyen-khoan/[code]">["params"]
}) {
  const { code } = await params
  const user = await requireUser(`/thanh-toan/chuyen-khoan/${code}`)
  if (!isBookingCode(code)) notFound()
  const account = bankAccountFromEnv()
  if (!account || !paymentMethods().bankTransfer) notFound()

  await io()
  const booking = await db.booking.findUnique({
    where: { code },
    select: {
      code: true,
      userId: true,
      status: true,
      expiresAt: true,
      totalPrice: true,
      startAt: true,
      endAt: true,
      court: { select: { name: true } },
    },
  })
  if (!booking || booking.userId !== user.id) notFound()

  const detailHref = `/tai-khoan/don-dat/${booking.code}`
  const back = (
    <Link
      href={detailHref}
      className="mb-6 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" /> Chi tiết đơn {booking.code}
    </Link>
  )

  if (booking.status === "CONFIRMED") {
    return (
      <div className="mx-auto max-w-xl">
        {back}
        <div className="space-y-4 rounded-3xl border bg-card p-8 text-center">
          <CheckCircle2 className="mx-auto size-14 text-primary" />
          <h1 className="text-3xl font-bold uppercase italic">Đã nhận tiền</h1>
          <p className="text-muted-foreground">
            Đơn {booking.code} đã được xác nhận. Hẹn gặp bạn ở {booking.court.name} lúc{" "}
            {formatVnTime(booking.startAt)} ngày {formatVnDate(booking.startAt)}.
          </p>
          <Button asChild size="lg">
            <Link href={detailHref}>Xem đơn đặt sân</Link>
          </Button>
        </div>
      </div>
    )
  }

  const holding =
    booking.status === "PENDING_PAYMENT" && booking.expiresAt && booking.expiresAt > new Date()
  if (!holding) {
    return (
      <div className="mx-auto max-w-xl">
        {back}
        <div className="space-y-4 rounded-3xl border bg-card p-8 text-center">
          <Clock className="mx-auto size-14 text-muted-foreground" />
          <h1 className="text-3xl font-bold uppercase italic">Không còn chờ thanh toán</h1>
          <p className="text-muted-foreground">
            Đơn đã hết thời gian giữ chỗ hoặc đã đổi trạng thái. Nếu bạn đã chuyển khoản, sân sẽ
            kiểm tra và hoàn tiền cho bạn.
          </p>
          <Button asChild size="lg" variant="outline">
            <Link href={detailHref}>Xem đơn đặt sân</Link>
          </Button>
        </div>
      </div>
    )
  }

  const payload = buildVietQrPayload({
    bin: account.bin,
    accountNo: account.accountNo,
    amount: booking.totalPrice,
    content: booking.code,
  })
  const qr = await QRCode.toDataURL(payload, { errorCorrectionLevel: "M", margin: 1, width: 560 })
  const rows = [
    { label: "Ngân hàng", value: account.bankName },
    { label: "Số tài khoản", value: account.accountNo, copy: true },
    { label: "Chủ tài khoản", value: account.accountName },
    { label: "Số tiền", value: formatVnd(booking.totalPrice), copy: String(booking.totalPrice) },
    { label: "Nội dung", value: booking.code, copy: true, strong: true },
  ]

  return (
    <div>
      {back}
      <h1 className="mb-2 text-4xl font-bold uppercase italic">Chuyển khoản</h1>
      <p className="mb-6 text-muted-foreground">
        {booking.court.name} · {formatVnTime(booking.startAt)}–{formatVnTime(booking.endAt)}{" "}
        {formatVnDate(booking.startAt)}
      </p>

      <div className="grid gap-6 md:grid-cols-[1fr_1.1fr]">
        <div className="self-start rounded-3xl border bg-white p-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- ảnh data URL tạo ở server */}
          <img
            src={qr}
            alt={`Mã VietQR chuyển ${formatVnd(booking.totalPrice)} đến ${account.bankName} ${account.accountNo}, nội dung ${booking.code}`}
            width={560}
            height={560}
            className="aspect-square w-full"
          />
          <p className="mt-2 text-center text-sm text-neutral-600">
            Mở app ngân hàng, chọn Quét mã QR
          </p>
        </div>

        <div className="space-y-4">
          <HoldCountdown expiresAt={booking.expiresAt!.toISOString()} />
          <dl className="divide-y rounded-3xl border bg-card">
            {rows.map((row) => (
              <div key={row.label} className="flex items-center gap-3 px-5 py-3">
                <dt className="w-28 shrink-0 text-sm text-muted-foreground">{row.label}</dt>
                <dd
                  className={
                    row.strong
                      ? "flex-1 font-mono text-lg font-bold text-primary"
                      : "flex-1 font-semibold"
                  }
                >
                  {row.value}
                </dd>
                {row.copy && (
                  <CopyButton
                    value={typeof row.copy === "string" ? row.copy : row.value}
                    label={row.label.toLowerCase()}
                  />
                )}
              </div>
            ))}
          </dl>
          <p className="rounded-2xl bg-muted p-4 text-sm">
            Giữ nguyên <strong>số tiền</strong> và <strong>nội dung {booking.code}</strong> để đơn
            được xác nhận tự động trong vài giây. Trang này sẽ tự cập nhật khi nhận được tiền.
          </p>
        </div>
      </div>
      {/* Chờ webhook SePay: tải lại mỗi 4 giây trong thời gian giữ chỗ (tối đa 15 phút). */}
      <AutoRefresh intervalMs={4000} maxTries={225} />
    </div>
  )
}
