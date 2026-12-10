// Bảng giá của một sân, dựng từ các dòng price_rules. Hàm thuần (không đọc database) để test được.
//
// Quy tắc chọn giá: với mỗi loại ngày, nếu sân có giá riêng (price_rules.court_id = sân này) thì
// dùng giá riêng; nếu không thì dùng giá chung của môn (court_id = null). Bộ tính giá ở bước 6
// dùng đúng quy tắc này.

export type DayTypeCode = "WEEKDAY" | "WEEKEND" | "HOLIDAY"

export const DAY_TYPES: DayTypeCode[] = ["WEEKDAY", "WEEKEND", "HOLIDAY"]

export const DAY_TYPE_LABEL: Record<DayTypeCode, string> = {
  WEEKDAY: "Ngày thường (T2–T6)",
  WEEKEND: "Cuối tuần (T7, CN)",
  HOLIDAY: "Ngày lễ",
}

export type PriceRuleRow = {
  sport: string
  courtId: string | null
  dayType: DayTypeCode
  startMinute: number
  endMinute: number
  pricePerHour: number
}

export type PriceBand = { startMinute: number; endMinute: number; pricePerHour: number }

export type PriceTable = Record<DayTypeCode, PriceBand[]>

/** Các dòng giá áp dụng cho một sân vào một loại ngày, sắp theo giờ bắt đầu. */
export function rulesForCourt(
  rules: PriceRuleRow[],
  court: { id: string; sport: string },
  dayType: DayTypeCode
): PriceBand[] {
  const ofDay = rules.filter((r) => r.sport === court.sport && r.dayType === dayType)
  const own = ofDay.filter((r) => r.courtId === court.id)
  const chosen = own.length > 0 ? own : ofDay.filter((r) => r.courtId === null)
  return chosen
    .map(({ startMinute, endMinute, pricePerHour }) => ({ startMinute, endMinute, pricePerHour }))
    .sort((a, b) => a.startMinute - b.startMinute)
}

export function buildPriceTable(
  rules: PriceRuleRow[],
  court: { id: string; sport: string }
): PriceTable {
  return {
    WEEKDAY: rulesForCourt(rules, court, "WEEKDAY"),
    WEEKEND: rulesForCourt(rules, court, "WEEKEND"),
    HOLIDAY: rulesForCourt(rules, court, "HOLIDAY"),
  }
}

/** Giá thấp nhất mỗi giờ trong bảng giá (để hiện "từ ... đ/giờ"). Null nếu sân chưa có giá. */
export function minPricePerHour(table: PriceTable): number | null {
  const prices = DAY_TYPES.flatMap((d) => table[d].map((b) => b.pricePerHour))
  return prices.length > 0 ? Math.min(...prices) : null
}
