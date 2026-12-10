// Bảng giá hiển thị của một sân (trang /san/[id]). Dựng từ đúng quy tắc của bộ tính giá
// (src/lib/pricing.ts): đi qua từng ô 30 phút trong giờ mở cửa, lấy giá của ô, rồi gộp các ô liền
// nhau cùng giá thành một khung giờ. Nhờ vậy bảng giá luôn khớp với số tiền khách phải trả.

import { CLOSE_MINUTE, OPEN_MINUTE, SLOT_MINUTES } from "@/lib/booking-rules"
import {
  type DayTypeCode,
  type PriceRuleRow,
  type PricingCourt,
  resolveSlotRule,
} from "@/lib/pricing"

export type { DayTypeCode, PriceRuleRow }

export const DAY_TYPES: DayTypeCode[] = ["WEEKDAY", "WEEKEND", "HOLIDAY"]

export const DAY_TYPE_LABEL: Record<DayTypeCode, string> = {
  WEEKDAY: "Ngày thường (T2–T6)",
  WEEKEND: "Cuối tuần (T7, CN)",
  HOLIDAY: "Ngày lễ",
}

export type PriceBand = { startMinute: number; endMinute: number; pricePerHour: number }

export type PriceTable = Record<DayTypeCode, PriceBand[]>

/** Các khung giờ và giá của một sân vào một loại ngày. Giờ không có giá thì bị bỏ trống. */
export function bandsForDay(
  rules: PriceRuleRow[],
  court: PricingCourt,
  dayType: DayTypeCode
): PriceBand[] {
  const bands: PriceBand[] = []
  for (let minute = OPEN_MINUTE; minute < CLOSE_MINUTE; minute += SLOT_MINUTES) {
    const resolved = resolveSlotRule(rules, court, dayType, minute)
    if (!resolved) continue
    const { pricePerHour } = resolved.rule
    const last = bands[bands.length - 1]
    if (last && last.endMinute === minute && last.pricePerHour === pricePerHour) {
      last.endMinute = minute + SLOT_MINUTES
    } else {
      bands.push({ startMinute: minute, endMinute: minute + SLOT_MINUTES, pricePerHour })
    }
  }
  return bands
}

export function buildPriceTable(rules: PriceRuleRow[], court: PricingCourt): PriceTable {
  return {
    WEEKDAY: bandsForDay(rules, court, "WEEKDAY"),
    WEEKEND: bandsForDay(rules, court, "WEEKEND"),
    HOLIDAY: bandsForDay(rules, court, "HOLIDAY"),
  }
}

/** Giá thấp nhất mỗi giờ trong bảng giá (để hiện "từ ... đ/giờ"). Null nếu sân chưa có giá. */
export function minPricePerHour(table: PriceTable): number | null {
  const prices = DAY_TYPES.flatMap((d) => table[d].map((b) => b.pricePerHour))
  return prices.length > 0 ? Math.min(...prices) : null
}
