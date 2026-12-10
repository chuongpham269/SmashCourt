// Bộ tính giá (docs/SPEC.md mục 3.2). Hàm thuần: không đọc database, không phụ thuộc giao diện,
// không phụ thuộc múi giờ của máy chủ. Phía server dùng getPriceQuote() trong src/lib/price-quote.ts.
//
// Quy tắc:
// - Chia đơn thành các ô 30 phút, tính giá từng ô rồi cộng lại (đơn vắt qua giờ cao điểm thì
//   mỗi phần tính theo giá của khung giờ đó).
// - Loại ngày: ngày lễ (bảng holidays) > cuối tuần (T7, CN) > ngày thường.
// - Với mỗi ô: quy tắc giá riêng của sân khớp ô đó được ưu tiên; không có thì dùng giá chung
//   của môn. Nhờ vậy admin có thể đặt giá riêng chỉ cho một phần ngày (ví dụ giờ cao điểm).
// - Ô nào không có quy tắc nào khớp thì báo lỗi rõ ràng, không tự đoán giá.

import { SLOT_MINUTES } from "@/lib/booking-rules"
import { dayOfWeekOfDateKey, formatMinuteOfDay, toVnDateKey, toVnMinuteOfDay } from "@/lib/time"

export type DayTypeCode = "WEEKDAY" | "WEEKEND" | "HOLIDAY"

export type PriceRuleRow = {
  sport: string
  courtId: string | null
  dayType: DayTypeCode
  /** Phút trong ngày theo giờ Việt Nam, khoảng [startMinute, endMinute). */
  startMinute: number
  endMinute: number
  pricePerHour: number
}

export type PricingCourt = { id: string; sport: string; name?: string }

export type PriceSlot = {
  startMinute: number
  endMinute: number
  pricePerHour: number
  /** Giá của ô này (nửa giờ). */
  price: number
  /** Giá lấy từ quy tắc riêng của sân hay giá chung của môn. */
  source: "court" | "sport"
}

export type PriceQuote = {
  /** Ngày theo lịch Việt Nam, "YYYY-MM-DD". */
  dateKey: string
  dayType: DayTypeCode
  startMinute: number
  endMinute: number
  slots: PriceSlot[]
  total: number
}

export type PricingErrorCode = "invalid_range" | "missing_rule"

export class PricingError extends Error {
  constructor(
    public readonly code: PricingErrorCode,
    message: string,
    /** Với missing_rule: các ô (phút bắt đầu) không có giá. */
    public readonly missingMinutes: number[] = []
  ) {
    super(message)
    this.name = "PricingError"
  }
}

/** Loại ngày của một ngày Việt Nam. Ngày lễ ưu tiên hơn cuối tuần. */
export function dayTypeOf(dateKey: string, holidayDateKeys: Iterable<string>): DayTypeCode {
  if (new Set(holidayDateKeys).has(dateKey)) return "HOLIDAY"
  const dow = dayOfWeekOfDateKey(dateKey)
  return dow === 0 || dow === 6 ? "WEEKEND" : "WEEKDAY"
}

/** Quy tắc giá áp dụng cho ô bắt đầu ở `minute` (giá riêng của sân trước, rồi giá chung của môn). */
export function resolveSlotRule(
  rules: PriceRuleRow[],
  court: PricingCourt,
  dayType: DayTypeCode,
  minute: number
): { rule: PriceRuleRow; source: "court" | "sport" } | null {
  const covers = (r: PriceRuleRow) =>
    r.sport === court.sport &&
    r.dayType === dayType &&
    r.startMinute <= minute &&
    minute + SLOT_MINUTES <= r.endMinute
  const own = rules.find((r) => r.courtId === court.id && covers(r))
  if (own) return { rule: own, source: "court" }
  const general = rules.find((r) => r.courtId === null && covers(r))
  return general ? { rule: general, source: "sport" } : null
}

/** Giá của một ô 30 phút từ giá mỗi giờ. */
export function slotPrice(pricePerHour: number): number {
  return (pricePerHour * SLOT_MINUTES) / 60
}

/**
 * Tính giá theo ngày Việt Nam và khoảng phút trong ngày [startMinute, endMinute).
 * Ném PricingError nếu khoảng sai hoặc có ô không có giá.
 */
export function quoteByMinutes(input: {
  court: PricingCourt
  dateKey: string
  startMinute: number
  endMinute: number
  rules: PriceRuleRow[]
  holidayDateKeys: Iterable<string>
}): PriceQuote {
  const { court, dateKey, startMinute, endMinute, rules } = input

  if (!Number.isInteger(startMinute) || !Number.isInteger(endMinute)) {
    throw new PricingError("invalid_range", "Giờ bắt đầu và kết thúc phải là số phút nguyên.")
  }
  if (startMinute < 0 || endMinute > 24 * 60 || endMinute <= startMinute) {
    throw new PricingError(
      "invalid_range",
      "Giờ kết thúc phải sau giờ bắt đầu, trong cùng một ngày."
    )
  }
  if (startMinute % SLOT_MINUTES !== 0 || endMinute % SLOT_MINUTES !== 0) {
    throw new PricingError(
      "invalid_range",
      `Giờ bắt đầu và kết thúc phải theo bước ${SLOT_MINUTES} phút (ví dụ 07:00, 07:30).`
    )
  }

  const dayType = dayTypeOf(dateKey, input.holidayDateKeys)
  const slots: PriceSlot[] = []
  const missing: number[] = []

  for (let minute = startMinute; minute < endMinute; minute += SLOT_MINUTES) {
    const resolved = resolveSlotRule(rules, court, dayType, minute)
    if (!resolved) {
      missing.push(minute)
      continue
    }
    const { pricePerHour } = resolved.rule
    slots.push({
      startMinute: minute,
      endMinute: minute + SLOT_MINUTES,
      pricePerHour,
      price: slotPrice(pricePerHour),
      source: resolved.source,
    })
  }

  if (missing.length > 0) {
    const where = missing.map(formatMinuteOfDay).join(", ")
    const courtName = court.name ? `${court.name}, ` : ""
    throw new PricingError(
      "missing_rule",
      `Chưa có giá cho ${courtName}ngày ${dateKey} (${dayType}), ô bắt đầu lúc: ${where}.`,
      missing
    )
  }

  // Giá VND thực tế là bội của 1.000 nên nửa giờ luôn là số nguyên; làm tròn để chắc chắn.
  const total = Math.round(slots.reduce((sum, s) => sum + s.price, 0))
  return { dateKey, dayType, startMinute, endMinute, slots, total }
}

/**
 * Tính giá cho một đơn từ hai thời điểm (Date, lưu UTC). Ngày và giờ được quy đổi sang giờ Việt Nam,
 * nên 07:00 giờ Việt Nam (= 00:00 UTC) tính đúng giá buổi sáng, bất kể máy chủ chạy múi giờ nào.
 */
export function quotePrice(input: {
  court: PricingCourt
  startAt: Date
  endAt: Date
  rules: PriceRuleRow[]
  holidayDateKeys: Iterable<string>
}): PriceQuote {
  const { startAt, endAt } = input
  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
    throw new PricingError("invalid_range", "Thời gian không hợp lệ.")
  }
  if (endAt <= startAt) {
    throw new PricingError("invalid_range", "Giờ kết thúc phải sau giờ bắt đầu.")
  }

  const dateKey = toVnDateKey(startAt)
  const startMinute = toVnMinuteOfDay(startAt)
  const durationMinutes = (endAt.getTime() - startAt.getTime()) / 60_000
  const endMinute = startMinute + durationMinutes
  if (endMinute > 24 * 60) {
    throw new PricingError("invalid_range", "Đơn đặt sân phải nằm trong một ngày.")
  }
  if (startAt.getUTCSeconds() !== 0 || startAt.getUTCMilliseconds() !== 0) {
    throw new PricingError("invalid_range", `Giờ bắt đầu phải theo bước ${SLOT_MINUTES} phút.`)
  }

  return quoteByMinutes({ ...input, dateKey, startMinute, endMinute })
}

export type QuoteLine = {
  startMinute: number
  endMinute: number
  pricePerHour: number
  amount: number
}

/** Gộp các ô liền nhau cùng giá thành từng dòng để hiển thị chi tiết giá. */
export function quoteLines(quote: Pick<PriceQuote, "slots">): QuoteLine[] {
  const lines: QuoteLine[] = []
  for (const slot of quote.slots) {
    const last = lines.at(-1)
    if (last && last.pricePerHour === slot.pricePerHour && last.endMinute === slot.startMinute) {
      last.endMinute = slot.endMinute
      last.amount += slot.price
    } else {
      lines.push({
        startMinute: slot.startMinute,
        endMinute: slot.endMinute,
        pricePerHour: slot.pricePerHour,
        amount: slot.price,
      })
    }
  }
  return lines.map((line) => ({ ...line, amount: Math.round(line.amount) }))
}
