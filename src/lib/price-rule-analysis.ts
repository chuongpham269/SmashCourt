// Kiểm tra bảng giá cho trang admin (bước 14): khung giờ chồng nhau và khoảng giờ mở cửa chưa có
// giá. Hàm thuần. Chỉ là cảnh báo: admin vẫn lưu được, nhưng ô không có giá thì khách không đặt
// được, còn khung chồng nhau thì không rõ giá nào được áp dụng.
import { CLOSE_MINUTE, OPEN_MINUTE } from "@/lib/booking-rules"
import { formatMinuteOfDay } from "@/lib/time"

export type Range = { startMinute: number; endMinute: number }
export type RuleRange = Range & { id: string }

export type Overlap = { a: string; b: string; range: Range }

/** Các cặp khung giờ chồng nhau, kèm đoạn bị chồng. */
export function findOverlaps(rules: RuleRange[]): Overlap[] {
  const sorted = [...rules].sort(
    (x, y) => x.startMinute - y.startMinute || x.endMinute - y.endMinute
  )
  const overlaps: Overlap[] = []
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i]
      const b = sorted[j]
      if (b.startMinute >= a.endMinute) break
      overlaps.push({
        a: a.id,
        b: b.id,
        range: { startMinute: b.startMinute, endMinute: Math.min(a.endMinute, b.endMinute) },
      })
    }
  }
  return overlaps
}

/** Các khoảng trong [from, to) chưa được khung giờ nào phủ. */
export function findGaps(ranges: Range[], from = OPEN_MINUTE, to = CLOSE_MINUTE): Range[] {
  const sorted = ranges
    .map((r) => ({
      startMinute: Math.max(r.startMinute, from),
      endMinute: Math.min(r.endMinute, to),
    }))
    .filter((r) => r.startMinute < r.endMinute)
    .sort((x, y) => x.startMinute - y.startMinute)
  const gaps: Range[] = []
  let cursor = from
  for (const r of sorted) {
    if (r.startMinute > cursor) gaps.push({ startMinute: cursor, endMinute: r.startMinute })
    cursor = Math.max(cursor, r.endMinute)
  }
  if (cursor < to) gaps.push({ startMinute: cursor, endMinute: to })
  return gaps
}

export const formatRange = (r: Range) =>
  `${formatMinuteOfDay(r.startMinute)}–${formatMinuteOfDay(r.endMinute)}`

/**
 * Cảnh báo cho một loại ngày.
 * - Giá chung của môn: chồng nhau và khoảng hở trong giờ mở cửa.
 * - Giá riêng của sân: chồng nhau giữa các giá riêng; khoảng hở tính trên giá riêng cộng giá
 *   chung (giờ nào không có giá riêng thì dùng giá chung, cả hai đều không có mới là hở).
 */
export function analyzeDayRules(input: {
  scopeRules: RuleRange[]
  /** Giá chung của môn, chỉ truyền khi đang xem giá riêng của sân. */
  fallbackRules?: Range[]
}): { overlaps: Overlap[]; gaps: Range[] } {
  return {
    overlaps: findOverlaps(input.scopeRules),
    gaps: findGaps([...input.scopeRules, ...(input.fallbackRules ?? [])]),
  }
}
