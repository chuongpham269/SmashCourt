// Trang VNPay chuyển khách về sau khi thanh toán (vnp_ReturnUrl).
// CHỈ hiển thị: đọc trạng thái từ database. Việc cập nhật trạng thái do IPN đảm nhận
// (/api/payments/vnpay/ipn), vì khách có thể đóng trình duyệt hoặc sửa tham số trên URL.
import { CheckCircle2, Clock, XCircle } from "lucide-react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"
import { Suspense } from "react"

import { AutoRefresh } from "@/components/booking/auto-refresh"
import { Button } from "@/components/ui/button"
import { formatVnd } from "@/lib/format"
import { getPaymentResult } from "@/lib/payments"
import { requireUser } from "@/lib/session"
import { formatVnDate, formatVnTime } from "@/lib/time"
import { verifySignature, VNP_RESPONSE_MESSAGES, vnpayConfig } from "@/lib/vnpay"

export const metadata: Metadata = { title: "Kết quả thanh toán", robots: { index: false } }

export default function PaymentResultPage({ searchParams }: PageProps<"/thanh-toan/ket-qua">) {
  return (
    <section className="mx-auto w-full max-w-xl px-4 py-12 sm:px-6 md:py-20">
      <Suspense fallback={<div className="h-80 animate-pulse rounded-3xl bg-muted" />}>
        <PaymentResult searchParams={searchParams} />
      </Suspense>
    </section>
  )
}

async function PaymentResult({
  searchParams,
}: {
  searchParams: PageProps<"/thanh-toan/ket-qua">["searchParams"]
}) {
  const raw = await searchParams
  const params = Object.fromEntries(
    Object.entries(raw).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []))
  )
  const user = await requireUser(`/thanh-toan/ket-qua?${new URLSearchParams(params).toString()}`)
  await io()

  let signatureOk = false
  try {
    signatureOk = verifySignature(params, vnpayConfig().hashSecret)
  } catch {
    signatureOk = false
  }
  const payment = params.vnp_TxnRef ? await getPaymentResult(user.id, params.vnp_TxnRef) : null

  if (!signatureOk || !payment) {
    return (
      <Result
        icon={<XCircle className="size-10" />}
        tone="danger"
        title="Không xác định được giao dịch"
        description="Đường dẫn kết quả không hợp lệ hoặc giao dịch không thuộc tài khoản của bạn. Hãy xem trạng thái trong mục đơn đặt của tôi."
        actions={
          <Button asChild size="lg">
            <Link href="/tai-khoan/don-dat">Đơn đặt của tôi</Link>
          </Button>
        }
      />
    )
  }

  const { booking } = payment
  const bookingHref = `/tai-khoan/don-dat/${booking.code}`
  const summary = (
    <p className="text-sm text-muted-foreground">
      Đơn {booking.code} · {booking.court.name} · {formatVnTime(booking.startAt)}–
      {formatVnTime(booking.endAt)} ngày {formatVnDate(booking.startAt)} ·{" "}
      {formatVnd(booking.totalPrice)}
    </p>
  )

  if (payment.status === "SUCCESS" && booking.status === "CONFIRMED") {
    return (
      <Result
        icon={<CheckCircle2 className="size-10" />}
        tone="success"
        title="Đặt sân thành công!"
        description="Thanh toán đã được xác nhận. Hẹn gặp bạn ở sân."
        summary={summary}
        actions={
          <Button asChild size="lg">
            <Link href={bookingHref}>Xem đơn</Link>
          </Button>
        }
      />
    )
  }

  if (payment.status === "SUCCESS") {
    // Tiền về nhưng đơn đã hết hạn giữ chỗ (hoặc đã được trả bằng giao dịch khác).
    return (
      <Result
        icon={<Clock className="size-10" />}
        tone="warning"
        title="Đã nhận tiền nhưng đơn không còn giữ chỗ"
        description="Thanh toán về sau khi đơn hết thời gian giữ chỗ. Sân sẽ liên hệ và hoàn tiền cho bạn."
        summary={summary}
        actions={
          <Button asChild size="lg" variant="outline">
            <Link href={bookingHref}>Xem đơn</Link>
          </Button>
        }
      />
    )
  }

  if (payment.status === "FAILED") {
    const reason =
      VNP_RESPONSE_MESSAGES[params.vnp_ResponseCode ?? ""] ?? "Giao dịch không thành công."
    return (
      <Result
        icon={<XCircle className="size-10" />}
        tone="danger"
        title="Thanh toán chưa thành công"
        description={`${reason} Nếu còn thời gian giữ chỗ, bạn có thể thanh toán lại.`}
        summary={summary}
        actions={
          <Button asChild size="lg">
            <Link href={bookingHref}>Thử lại</Link>
          </Button>
        }
      />
    )
  }

  // Chưa nhận được IPN: chờ VNPay xác nhận, tự tải lại.
  return (
    <>
      <AutoRefresh />
      <Result
        icon={<Clock className="size-10 animate-pulse" />}
        tone="warning"
        title="Đang chờ VNPay xác nhận"
        description="Trang sẽ tự cập nhật khi có kết quả. Vui lòng không thanh toán lại trong lúc này."
        summary={summary}
        actions={
          <Button asChild size="lg" variant="outline">
            <Link href={bookingHref}>Xem đơn</Link>
          </Button>
        }
      />
    </>
  )
}

const TONES = {
  success: "bg-primary/15 text-primary",
  warning: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  danger: "bg-destructive/15 text-destructive",
}

function Result(props: {
  icon: React.ReactNode
  tone: keyof typeof TONES
  title: string
  description: string
  summary?: React.ReactNode
  actions: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <span className={`grid size-20 place-items-center rounded-full ${TONES[props.tone]}`}>
        {props.icon}
      </span>
      <h1 className="text-4xl font-bold uppercase italic sm:text-5xl">{props.title}</h1>
      <p className="text-muted-foreground">{props.description}</p>
      {props.summary}
      <div className="mt-2">{props.actions}</div>
    </div>
  )
}
