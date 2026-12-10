// Trạng thái đơn hiển thị cho khách. Đơn chờ thanh toán đã quá hạn nhưng cron chưa kịp chuyển
// sang EXPIRED vẫn hiện là "Hết hạn giữ chỗ".
import type { BookingStatus } from "@/generated/prisma/enums"

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  PENDING_PAYMENT: "Chờ thanh toán",
  CONFIRMED: "Đã xác nhận",
  EXPIRED: "Hết hạn giữ chỗ",
  PAYMENT_FAILED: "Thanh toán thất bại",
  CANCELLED_REFUND_PENDING: "Đã hủy, chờ hoàn tiền",
  REFUNDED: "Đã hoàn tiền",
  CANCELLED_BY_ADMIN: "Sân đã hủy",
}

export type StatusTone = "warning" | "success" | "muted" | "danger"

export const BOOKING_STATUS_TONE: Record<BookingStatus, StatusTone> = {
  PENDING_PAYMENT: "warning",
  CONFIRMED: "success",
  EXPIRED: "muted",
  PAYMENT_FAILED: "danger",
  CANCELLED_REFUND_PENDING: "muted",
  REFUNDED: "muted",
  CANCELLED_BY_ADMIN: "danger",
}

export function effectiveStatus(
  booking: { status: BookingStatus; expiresAt: Date | null },
  now: Date
): BookingStatus {
  if (
    booking.status === "PENDING_PAYMENT" &&
    (!booking.expiresAt || booking.expiresAt.getTime() <= now.getTime())
  ) {
    return "EXPIRED"
  }
  return booking.status
}
