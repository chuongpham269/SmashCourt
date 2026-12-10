// Kiểm tra quy tắc thời gian khi khách đặt sân (docs/SPEC.md mục 3.1). Hàm thuần, tính theo giờ
// Việt Nam, không phụ thuộc múi giờ của máy chủ. Các quy tắc cần database (sân hoạt động, khóa sân,
// trùng lịch, tối đa 3 đơn) nằm trong create-booking.ts.

import {
  CANCEL_BEFORE_HOURS,
  CLOSE_MINUTE,
  MAX_DAYS_AHEAD,
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  MIN_LEAD_MINUTES,
  OPEN_MINUTE,
  SLOT_MINUTES,
} from "@/lib/booking-rules"
import { diffDateKeys, toVnDateKey, toVnMinuteOfDay } from "@/lib/time"

export type BookingRuleCode =
  "invalid_time" | "slot_alignment" | "duration" | "opening_hours" | "too_far_ahead" | "too_soon"

export const BOOKING_RULE_MESSAGES: Record<BookingRuleCode, string> = {
  invalid_time: "Thời gian đặt sân không hợp lệ.",
  slot_alignment: "Giờ bắt đầu và kết thúc phải theo bước 30 phút (ví dụ 18:00, 18:30).",
  duration: `Thời lượng mỗi lượt từ ${MIN_DURATION_MINUTES} phút đến ${MAX_DURATION_MINUTES / 60} giờ.`,
  opening_hours: "Sân chỉ mở cửa từ 07:00 đến 22:00.",
  too_far_ahead: `Chỉ đặt trước được tối đa ${MAX_DAYS_AHEAD} ngày.`,
  too_soon: `Phải đặt trước giờ chơi ít nhất ${MIN_LEAD_MINUTES / 60} giờ.`,
}

const MINUTE = 60_000

/** Trả về mã quy tắc bị vi phạm đầu tiên, hoặc null nếu hợp lệ. */
export function checkBookingTime(startAt: Date, endAt: Date, now: Date): BookingRuleCode | null {
  const start = startAt.getTime()
  const end = endAt.getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return "invalid_time"

  if (start % (SLOT_MINUTES * MINUTE) !== 0 || end % (SLOT_MINUTES * MINUTE) !== 0) {
    return "slot_alignment"
  }

  const duration = (end - start) / MINUTE
  if (duration < MIN_DURATION_MINUTES || duration > MAX_DURATION_MINUTES) return "duration"

  // Cùng một ngày (giờ Việt Nam) và nằm trong 07:00-22:00. Kết thúc đúng 22:00 vẫn hợp lệ.
  const dateKey = toVnDateKey(startAt)
  const startMinute = toVnMinuteOfDay(startAt)
  const endMinute = startMinute + duration
  if (startMinute < OPEN_MINUTE || endMinute > CLOSE_MINUTE) return "opening_hours"

  const daysAhead = diffDateKeys(toVnDateKey(now), dateKey)
  if (daysAhead > MAX_DAYS_AHEAD) return "too_far_ahead"
  if (start < now.getTime() + MIN_LEAD_MINUTES * MINUTE) return "too_soon"

  return null
}

/** Hạn cuối được hủy đơn: giờ bắt đầu trừ 24 giờ. */
export function cancelDeadline(startAt: Date): Date {
  return new Date(startAt.getTime() - CANCEL_BEFORE_HOURS * 60 * MINUTE)
}

/** Đơn còn hủy được không (khách tự hủy, docs/SPEC.md mục 3.4). */
export function canCancelAt(startAt: Date, now: Date): boolean {
  return now.getTime() <= cancelDeadline(startAt).getTime()
}
