// Khách tự hủy đơn (docs/SPEC.md mục 3.4): chỉ đơn đã thanh toán, chỉ khi còn ít nhất 24 giờ
// trước giờ chơi. Hủy -> CANCELLED_REFUND_PENDING (sân được nhả ngay vì EXCLUDE chỉ tính đơn
// đang giữ sân), admin hoàn tiền thủ công sau. Trigger trong database tự phát realtime.
import "server-only"

import { writeAuditLog } from "@/lib/audit"
import { isBookingCode } from "@/lib/booking-code"
import { canCustomerCancel } from "@/lib/booking-history"
import { CANCEL_BEFORE_HOURS } from "@/lib/booking-rules"
import { db } from "@/lib/db"
import { notify } from "@/lib/notify"

export type CancelBookingResult =
  { ok: true } | { ok: false; code: "not_found" | "not_cancellable" | "too_late"; message: string }

export async function cancelBooking(input: {
  userId: string
  bookingCode: string
  now?: Date
}): Promise<CancelBookingResult> {
  const now = input.now ?? new Date()
  const code = input.bookingCode.toUpperCase()
  const notFound: CancelBookingResult = {
    ok: false,
    code: "not_found",
    message: "Không tìm thấy đơn đặt sân.",
  }
  if (!isBookingCode(code)) return notFound

  const result = await db.$transaction(
    async (tx): Promise<CancelBookingResult & { bookingId?: string }> => {
      // Khóa đơn để không đụng với IPN hay admin đang xử lý cùng đơn.
      const rows = await tx.$queryRaw<
        { id: string; user_id: string | null; status: string; start_at: Date }[]
      >`SELECT id, user_id, status::text AS status, start_at FROM bookings WHERE code = ${code} FOR UPDATE`
      const booking = rows[0]
      // Đơn của người khác coi như không tồn tại (không để lộ là mã đơn có thật).
      if (!booking || booking.user_id !== input.userId) return notFound

      if (booking.status !== "CONFIRMED") {
        return {
          ok: false,
          code: "not_cancellable",
          message: "Chỉ hủy được đơn đã thanh toán và chưa bị hủy.",
        }
      }
      if (!canCustomerCancel({ status: "CONFIRMED", startAt: booking.start_at }, now)) {
        return {
          ok: false,
          code: "too_late",
          message: `Chỉ hủy được khi còn ít nhất ${CANCEL_BEFORE_HOURS} giờ trước giờ chơi.`,
        }
      }

      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: "CANCELLED_REFUND_PENDING",
          cancelledAt: now,
          refundNote: "Khách tự hủy trước giờ chơi ít nhất 24 giờ. Cần hoàn tiền.",
        },
      })
      await writeAuditLog(
        {
          actorId: input.userId,
          action: "booking.cancel",
          entityType: "booking",
          entityId: booking.id,
          before: { status: "CONFIRMED" },
          after: { status: "CANCELLED_REFUND_PENDING" },
        },
        tx
      )
      return { ok: true, bookingId: booking.id }
    }
  )

  if (!result.ok) return result
  // Báo khách (thông báo + email) và báo admin cần hoàn tiền, sau khi đã commit.
  if (result.bookingId) {
    await notify({ kind: "booking.cancelled", bookingId: result.bookingId, by: "customer" })
  }
  return { ok: true }
}
