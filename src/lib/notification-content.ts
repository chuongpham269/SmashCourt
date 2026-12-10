// Nội dung thông báo theo từng sự kiện (docs/SPEC.md mục 3.6). Hàm thuần, không đụng database.
import type { NotificationType } from "@/generated/prisma/enums"
import { formatVnd } from "@/lib/format"
import {
  dayOfWeekOfDateKey,
  formatVnDate,
  formatVnTime,
  toVnDateKey,
  vnWeekdayName,
} from "@/lib/time"

/** Sự kiện nghiệp vụ cần báo cho khách và/hoặc admin. */
export type NotifyEvent =
  | { kind: "booking.confirmed"; bookingId: string }
  | { kind: "payment.failed"; bookingId: string; reason?: string }
  | { kind: "booking.expired"; bookingId: string }
  | {
      kind: "booking.cancelled"
      bookingId: string
      /** customer: khách tự hủy; admin: sân hủy; late_payment: tiền về sau khi hết hạn giữ chỗ. */
      by: "customer" | "admin" | "late_payment"
    }
  | { kind: "booking.refunded"; bookingId: string }
  /** Khách trả thừa (2 giao dịch cho một đơn): chỉ báo admin. */
  | { kind: "payment.needs_refund"; bookingId: string; amount: number }

export type BookingInfo = {
  code: string
  courtName: string
  sportName: string
  startAt: Date
  endAt: Date
  totalPrice: number
}

export type NotificationMessage = {
  type: NotificationType
  title: string
  body: string
  link: string
}

export const customerBookingLink = (code: string) => `/tai-khoan/don-dat/${code}`
export const adminBookingLink = (code: string) => `/admin/don-dat?ma=${code}`

/** "Sân 2 · Cầu lông, 18:00–19:30 Thứ sáu 11/12/2026" */
export function describeBooking(b: BookingInfo): string {
  const dateKey = toVnDateKey(b.startAt)
  return `${b.courtName} · ${b.sportName}, ${formatVnTime(b.startAt)}–${formatVnTime(b.endAt)} ${vnWeekdayName(dayOfWeekOfDateKey(dateKey))} ${formatVnDate(b.startAt)}`
}

/** Thông báo cho khách đặt đơn; null nếu sự kiện này không báo khách. */
export function customerMessage(event: NotifyEvent, b: BookingInfo): NotificationMessage | null {
  const what = describeBooking(b)
  const link = customerBookingLink(b.code)
  switch (event.kind) {
    case "booking.confirmed":
      return {
        type: "BOOKING_CONFIRMED",
        title: `Đặt sân thành công: ${b.code}`,
        body: `${what}. Đã thanh toán ${formatVnd(b.totalPrice)}. Hẹn gặp bạn ở sân!`,
        link,
      }
    case "payment.failed":
      return {
        type: "PAYMENT_FAILED",
        title: `Thanh toán chưa thành công: ${b.code}`,
        body: `${event.reason ? `${event.reason} ` : ""}Sân vẫn được giữ đến hết thời gian giữ chỗ, bạn có thể thanh toán lại.`,
        link,
      }
    case "booking.expired":
      return {
        type: "BOOKING_EXPIRED",
        title: `Đơn ${b.code} đã hết hạn giữ chỗ`,
        body: `${what}. Quá 15 phút chưa thanh toán nên sân đã được nhả. Bạn có thể đặt lại nếu sân còn trống.`,
        link,
      }
    case "booking.cancelled":
      return {
        type: "BOOKING_CANCELLED",
        title: `Đơn ${b.code} đã hủy`,
        body:
          event.by === "late_payment"
            ? `${what}. Tiền về sau khi đơn đã hết hạn giữ chỗ nên không giữ được sân. Sân sẽ hoàn lại ${formatVnd(b.totalPrice)} cho bạn.`
            : event.by === "admin"
              ? `${what}. Sân đã hủy đơn này và sẽ hoàn lại ${formatVnd(b.totalPrice)} cho bạn.`
              : `${what}. Sân sẽ hoàn lại ${formatVnd(b.totalPrice)} cho bạn thủ công.`,
        link,
      }
    case "booking.refunded":
      return {
        type: "BOOKING_REFUNDED",
        title: `Đã hoàn tiền đơn ${b.code}`,
        body: `Sân đã hoàn lại ${formatVnd(b.totalPrice)} cho đơn ${what}.`,
        link,
      }
    case "payment.needs_refund":
      return null
  }
}

/** Thông báo cho admin; null nếu sự kiện này không báo admin. */
export function adminMessage(event: NotifyEvent, b: BookingInfo): NotificationMessage | null {
  const what = describeBooking(b)
  const link = adminBookingLink(b.code)
  switch (event.kind) {
    case "booking.confirmed":
      return {
        type: "ADMIN_NEW_BOOKING",
        title: `Đơn mới đã thanh toán: ${b.code}`,
        body: `${what} · ${formatVnd(b.totalPrice)}.`,
        link,
      }
    case "booking.cancelled":
      return {
        type: "ADMIN_REFUND_REQUEST",
        title: `Cần hoàn tiền đơn ${b.code}`,
        body: `${event.by === "late_payment" ? "Tiền về sau khi hết hạn giữ chỗ" : "Khách đã hủy đơn"}: ${what}. Hoàn ${formatVnd(b.totalPrice)}.`,
        link,
      }
    case "payment.needs_refund":
      return {
        type: "ADMIN_REFUND_REQUEST",
        title: `Khách trả thừa đơn ${b.code}`,
        body: `Nhận thêm một khoản ${formatVnd(event.amount)} cho đơn ${what}. Cần hoàn lại khoản thừa.`,
        link,
      }
    default:
      return null
  }
}
