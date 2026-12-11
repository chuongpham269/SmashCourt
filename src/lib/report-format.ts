// Định dạng số liệu báo cáo (dùng chung cho trang, Excel, PDF). Hàm thuần.
export const DOW_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]
/** Thứ tự hiển thị hàng trong heatmap: thứ hai trước, chủ nhật cuối. */
export const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0]
/** Các giờ bắt đầu trong giờ mở cửa: 7..21. */
export const HOURS = Array.from({ length: 15 }, (_, i) => 7 + i)

export function formatPercent(rate: number | null): string {
  if (rate === null) return "–"
  return `${(rate * 100).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`
}

export function formatHours(hours: number): string {
  return `${hours.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giờ`
}

/** "2026-12-05" -> "05/12". */
export function shortDate(dateKey: string): string {
  return `${dateKey.slice(8, 10)}/${dateKey.slice(5, 7)}`
}

/** "2026-12-05" -> "05/12/2026". */
export function fullDate(dateKey: string): string {
  return `${dateKey.slice(8, 10)}/${dateKey.slice(5, 7)}/${dateKey.slice(0, 4)}`
}

/** "2026-12" -> "Th12/2026". */
export function monthLabel(month: string): string {
  return `Th${Number(month.slice(5, 7))}/${month.slice(0, 4)}`
}

/** Số tiền rút gọn cho nhãn trục: 1.250.000 -> "1,3tr", 450.000 -> "450k". */
export function compactVnd(amount: number): string {
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}tr`
  }
  if (amount >= 1000) return `${Math.round(amount / 1000)}k`
  return String(amount)
}

/** Mốc trục y "đẹp" (1, 2, 5 x 10^n) cho giá trị lớn nhất. */
export function niceMax(value: number): number {
  if (value <= 0) return 1
  const exp = Math.pow(10, Math.floor(Math.log10(value)))
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (value <= step * exp) return step * exp
  }
  return 10 * exp
}
