// Lịch sử đặt sân của khách (docs/SPEC.md mục 3.4). Hàm thuần: chia tab và dựng lịch sử trạng thái
// từ nhật ký (AuditLog).
import type { BookingStatus } from "@/generated/prisma/enums"
import { canCancelAt } from "@/lib/booking-validation"
import { formatVnd } from "@/lib/format"

export const BOOKING_TABS = [
  { slug: "sap-toi", label: "Sắp tới" },
  { slug: "da-qua", label: "Đã qua" },
  { slug: "da-huy", label: "Đã hủy/hoàn tiền" },
] as const

export type BookingTab = (typeof BOOKING_TABS)[number]["slug"]

export const BOOKINGS_PAGE_SIZE = 10

export function parseBookingTab(value: unknown): BookingTab {
  return BOOKING_TABS.some((t) => t.slug === value) ? (value as BookingTab) : "sap-toi"
}

export function parsePage(value: unknown): number {
  const page = typeof value === "string" && /^\d{1,4}$/.test(value) ? Number(value) : 1
  return Math.max(1, page)
}

type TabInput = { status: BookingStatus; endAt: Date; expiresAt: Date | null }

/**
 * - Sắp tới: đã xác nhận, hoặc đang giữ chỗ còn hạn, và chưa kết thúc.
 * - Đã qua: đã xác nhận và đã chơi xong.
 * - Đã hủy/hoàn tiền: còn lại (hết hạn giữ chỗ, thanh toán thất bại, đã hủy, đã hoàn tiền).
 */
export function bookingTabOf(booking: TabInput, now: Date): BookingTab {
  const ended = booking.endAt.getTime() <= now.getTime()
  if (booking.status === "CONFIRMED") return ended ? "da-qua" : "sap-toi"
  if (
    booking.status === "PENDING_PAYMENT" &&
    booking.expiresAt !== null &&
    booking.expiresAt.getTime() > now.getTime() &&
    !ended
  ) {
    return "sap-toi"
  }
  return "da-huy"
}

/** Khách tự hủy được: đơn đã thanh toán (CONFIRMED) và còn ít nhất 24 giờ trước giờ chơi. */
export function canCustomerCancel(
  booking: { status: BookingStatus; startAt: Date },
  now: Date
): boolean {
  return booking.status === "CONFIRMED" && canCancelAt(booking.startAt, now)
}

export type AuditRow = {
  action: string
  entityType: string
  createdAt: Date
  actorId: string | null
  after: unknown
}

export type TimelineEntry = { at: Date; label: string; detail?: string }

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {}

/** Dựng lịch sử trạng thái đơn (cũ đến mới) từ nhật ký của đơn và của các giao dịch. */
export function buildTimeline(rows: AuditRow[], viewerId: string): TimelineEntry[] {
  const entries: TimelineEntry[] = []
  for (const row of [...rows].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) {
    const after = asRecord(row.after)
    const byViewer = row.actorId === viewerId
    switch (row.action) {
      case "booking.create":
        entries.push({
          at: row.createdAt,
          label: "Đặt sân, đang giữ chỗ chờ thanh toán",
          detail:
            typeof after.totalPrice === "number"
              ? `Tổng tiền ${formatVnd(after.totalPrice)}`
              : undefined,
        })
        break
      case "payment.success":
        entries.push({ at: row.createdAt, label: "Thanh toán VNPay thành công" })
        break
      case "payment.failed":
        entries.push({ at: row.createdAt, label: "Thanh toán VNPay không thành công" })
        break
      case "booking.confirm":
        entries.push({ at: row.createdAt, label: "Đơn đã được xác nhận" })
        break
      case "booking.expire":
        entries.push({ at: row.createdAt, label: "Hết thời gian giữ chỗ, sân đã được nhả" })
        break
      case "booking.paid_after_expiry":
        entries.push({
          at: row.createdAt,
          label: "Tiền về sau khi hết hạn giữ chỗ, chờ sân hoàn tiền",
        })
        break
      case "payment.needs_refund":
        entries.push({
          at: row.createdAt,
          label: "Nhận thừa một khoản thanh toán, chờ sân hoàn tiền",
        })
        break
      case "booking.cancel":
        entries.push({
          at: row.createdAt,
          label: byViewer
            ? "Bạn đã hủy đơn, chờ sân hoàn tiền"
            : "Đơn đã bị hủy, chờ sân hoàn tiền",
        })
        break
      case "booking.refund":
        entries.push({ at: row.createdAt, label: "Sân đã hoàn tiền" })
        break
      case "booking.cancel_by_admin":
        entries.push({ at: row.createdAt, label: "Sân đã hủy đơn" })
        break
      case "booking.reschedule":
        entries.push({ at: row.createdAt, label: "Sân đã đổi giờ hoặc đổi sân" })
        break
      default:
        // Thao tác nội bộ khác không hiện cho khách.
        break
    }
  }
  return entries
}
