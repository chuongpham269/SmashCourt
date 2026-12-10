// Gửi thông báo (docs/SPEC.md mục 3.6): tạo Notification trong database (chuông) và gửi email.
// Luôn gọi SAU khi transaction nghiệp vụ đã commit. Không bao giờ ném lỗi: thông báo hay email
// thất bại chỉ ghi log, không làm hỏng việc đặt sân, thanh toán hay hủy đơn.
import "server-only"

import { type BookingEmailKind, renderBookingEmail } from "@/emails/booking-emails"
import { db } from "@/lib/db"
import { appUrl, sendEmail } from "@/lib/email"
import { formatVnd } from "@/lib/format"
import {
  adminMessage,
  type BookingInfo,
  customerBookingLink,
  customerMessage,
  type NotificationMessage,
  type NotifyEvent,
} from "@/lib/notification-content"
import { sportByCode } from "@/lib/sports"
import {
  dayOfWeekOfDateKey,
  formatVnDate,
  formatVnTime,
  toVnDateKey,
  vnWeekdayName,
} from "@/lib/time"

export type { NotifyEvent } from "@/lib/notification-content"

function emailKind(event: NotifyEvent): BookingEmailKind | null {
  switch (event.kind) {
    case "booking.confirmed":
      return { kind: "confirmed" }
    case "payment.failed":
      return { kind: "payment_failed", reason: event.reason }
    case "booking.expired":
      return { kind: "expired" }
    case "booking.cancelled":
      return { kind: "cancelled", by: event.by }
    case "booking.refunded":
      return { kind: "refunded" }
    case "payment.needs_refund":
      return null
  }
}

async function loadBooking(bookingId: string) {
  return db.booking.findUnique({
    where: { id: bookingId },
    select: {
      code: true,
      startAt: true,
      endAt: true,
      totalPrice: true,
      court: { select: { name: true, sport: true } },
      user: { select: { id: true, name: true, email: true } },
    },
  })
}

async function adminIds(): Promise<string[]> {
  const admins = await db.user.findMany({ where: { role: "ADMIN" }, select: { id: true } })
  return admins.map((a) => a.id)
}

const toData = (userId: string, m: NotificationMessage) => ({
  userId,
  type: m.type,
  title: m.title,
  body: m.body,
  link: m.link,
})

/** Xử lý một hoặc nhiều sự kiện. Không bao giờ ném lỗi. */
export async function notify(events: NotifyEvent | NotifyEvent[]): Promise<void> {
  const list = Array.isArray(events) ? events : [events]
  let admins: string[] | null = null
  for (const event of list) {
    try {
      const booking = await loadBooking(event.bookingId)
      if (!booking) continue
      const info: BookingInfo = {
        code: booking.code,
        courtName: booking.court.name,
        sportName: sportByCode(booking.court.sport).name,
        startAt: booking.startAt,
        endAt: booking.endAt,
        totalPrice: booking.totalPrice,
      }

      // Thông báo trong hệ thống cho khách (đơn khách vãng lai do admin tạo thì không có user).
      const forCustomer = booking.user ? customerMessage(event, info) : null
      if (booking.user && forCustomer) {
        await db.notification.create({ data: toData(booking.user.id, forCustomer) })
      }

      // Thông báo cho mọi admin.
      const forAdmin = adminMessage(event, info)
      if (forAdmin) {
        admins ??= await adminIds()
        if (admins.length > 0) {
          await db.notification.createMany({ data: admins.map((id) => toData(id, forAdmin)) })
        }
      }

      // Email cho khách. sendEmail tự bắt lỗi và không ném.
      const kind = emailKind(event)
      if (booking.user && kind) {
        const dateKey = toVnDateKey(booking.startAt)
        const email = renderBookingEmail({
          ...kind,
          name: booking.user.name,
          url: appUrl(customerBookingLink(booking.code)),
          booking: {
            code: booking.code,
            court: `${info.courtName} · ${info.sportName}`,
            date: `${vnWeekdayName(dayOfWeekOfDateKey(dateKey))} ${formatVnDate(booking.startAt)}`,
            time: `${formatVnTime(booking.startAt)}–${formatVnTime(booking.endAt)}`,
            total: formatVnd(booking.totalPrice),
          },
        })
        await sendEmail({ to: booking.user.email, ...email })
      }
    } catch (error) {
      console.error(`[notify] lỗi khi xử lý sự kiện ${event.kind} (${event.bookingId})`, error)
    }
  }
}
