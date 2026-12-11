// Tham số trang báo cáo (?tu=YYYY-MM-DD&den=YYYY-MM-DD&mon=tennis). Hàm thuần.
import { type SportCode, sportBySlug } from "@/lib/sports"
import { addDaysToDateKey, diffDateKeys, isValidDateKey } from "@/lib/time"

export const MAX_REPORT_DAYS = 366

export type ReportRange = { from: string; to: string }
export type ReportFilter = ReportRange & { sport: SportCode | null; sportSlug: string | null }

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

function monthStart(dateKey: string): string {
  return `${dateKey.slice(0, 7)}-01`
}

function monthEnd(dateKey: string): string {
  const [y, m] = dateKey.split("-").map(Number)
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`
  return addDaysToDateKey(next, -1)
}

/** Các khoảng chọn nhanh, tính theo ngày hôm nay (giờ Việt Nam). */
export function reportPresets(today: string): { label: string; range: ReportRange }[] {
  const lastMonthEnd = addDaysToDateKey(monthStart(today), -1)
  return [
    { label: "7 ngày qua", range: { from: addDaysToDateKey(today, -6), to: today } },
    { label: "30 ngày qua", range: { from: addDaysToDateKey(today, -29), to: today } },
    { label: "Tháng này", range: { from: monthStart(today), to: monthEnd(today) } },
    { label: "Tháng trước", range: { from: monthStart(lastMonthEnd), to: lastMonthEnd } },
    {
      label: "Năm nay",
      range: { from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` },
    },
  ]
}

/**
 * Đọc bộ lọc từ URL. Mặc định: tháng này. Ngày sai, đảo ngược hoặc quá 366 ngày thì sửa lại cho
 * hợp lệ (không báo lỗi), để link nào cũng ra được một báo cáo.
 */
export function parseReportParams(
  raw: Record<string, string | string[] | undefined>,
  today: string
): ReportFilter {
  const sport = sportBySlug(first(raw.mon))
  let from = first(raw.tu) ?? ""
  let to = first(raw.den) ?? ""
  if (!isValidDateKey(from) || !isValidDateKey(to)) {
    from = monthStart(today)
    to = monthEnd(today)
  }
  if (from > to) [from, to] = [to, from]
  if (diffDateKeys(from, to) + 1 > MAX_REPORT_DAYS)
    from = addDaysToDateKey(to, -(MAX_REPORT_DAYS - 1))
  return { from, to, sport: sport?.code ?? null, sportSlug: sport?.slug ?? null }
}

export function reportQuery(filter: ReportRange & { sportSlug: string | null }): string {
  const q = new URLSearchParams({ tu: filter.from, den: filter.to })
  if (filter.sportSlug) q.set("mon", filter.sportSlug)
  return q.toString()
}

/** Danh sách ngày từ from tới to (bao gồm cả hai đầu). */
export function eachDay(from: string, to: string): string[] {
  const days: string[] = []
  for (let d = from; d <= to; d = addDaysToDateKey(d, 1)) days.push(d)
  return days
}

/** Danh sách tháng "YYYY-MM" giao với khoảng ngày. */
export function eachMonth(from: string, to: string): string[] {
  const months: string[] = []
  for (let m = from.slice(0, 7); m <= to.slice(0, 7);) {
    months.push(m)
    const [y, mm] = m.split("-").map(Number)
    m = mm === 12 ? `${y + 1}-01` : `${y}-${String(mm + 1).padStart(2, "0")}`
  }
  return months
}
