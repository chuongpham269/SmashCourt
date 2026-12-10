"use server"

import { revalidatePath } from "next/cache"
import { headers } from "next/headers"

import type { ActionResult } from "@/lib/action-result"
import { isBookingCode } from "@/lib/booking-code"
import { cancelBooking } from "@/lib/cancel-booking"
import { startVnpayPayment } from "@/lib/payments"
import { getCurrentUser } from "@/lib/session"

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
