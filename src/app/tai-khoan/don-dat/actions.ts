"use server"

import { revalidatePath, updateTag } from "next/cache"
import { headers } from "next/headers"

import { type ActionResult, invalidInput } from "@/lib/action-result"
import { isBookingCode } from "@/lib/booking-code"
import { cancelBooking } from "@/lib/cancel-booking"
import { COURTS_TAG, courtReviewsTag } from "@/lib/courts"
import { startVnpayPayment } from "@/lib/payments"
import { getCurrentUser } from "@/lib/session"
import { submitReview } from "@/lib/submit-review"
import { reviewSchema } from "@/lib/validations/review"

/** IP của khách (VNPay yêu cầu vnp_IpAddr). Trên Vercel lấy từ x-forwarded-for. */
async function clientIp(): Promise<string> {
  const h = await headers()
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim()
  const ip = forwarded || h.get("x-real-ip") || "127.0.0.1"
  return ip === "::1" ? "127.0.0.1" : ip.slice(0, 45)
}

export async function startPaymentAction(
  bookingCode: unknown
): Promise<ActionResult<{ url: string }>> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, message: "Phiên đăng nhập đã hết, vui lòng đăng nhập lại." }
  if (typeof bookingCode !== "string" || !isBookingCode(bookingCode)) {
    return { ok: false, message: "Mã đơn không hợp lệ." }
  }

  const result = await startVnpayPayment({
    userId: user.id,
    bookingCode,
    ipAddr: await clientIp(),
  })
  if (!result.ok) return { ok: false, code: result.code, message: result.message }
  return { ok: true, data: { url: result.url } }
}

export async function cancelBookingAction(bookingCode: unknown): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, message: "Phiên đăng nhập đã hết, vui lòng đăng nhập lại." }
  if (typeof bookingCode !== "string" || !isBookingCode(bookingCode)) {
    return { ok: false, message: "Mã đơn không hợp lệ." }
  }

  const result = await cancelBooking({ userId: user.id, bookingCode })
  if (!result.ok) return { ok: false, code: result.code, message: result.message }

  revalidatePath("/tai-khoan/don-dat")
  revalidatePath(`/tai-khoan/don-dat/${bookingCode}`)
  return {
    ok: true,
    message: "Đã hủy đơn. Sân sẽ hoàn tiền cho bạn thủ công trong thời gian sớm nhất.",
  }
}

export async function submitReviewAction(input: unknown): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, message: "Phiên đăng nhập đã hết, vui lòng đăng nhập lại." }
  const parsed = reviewSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)

  const result = await submitReview({ userId: user.id, ...parsed.data })
  if (!result.ok) return { ok: false, code: result.code, message: result.message }

  // Trang sân và thẻ sân (điểm trung bình) được cache: làm mới ngay để thấy đánh giá vừa gửi.
  updateTag(courtReviewsTag(result.courtId))
  updateTag(COURTS_TAG)
  revalidatePath("/tai-khoan/don-dat")
  revalidatePath(`/tai-khoan/don-dat/${parsed.data.bookingCode.toUpperCase()}`)
  return { ok: true, message: "Cảm ơn bạn đã đánh giá!" }
}
