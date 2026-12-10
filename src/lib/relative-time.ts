import { formatVnDate, formatVnTime } from "@/lib/time"

/** "Vừa xong", "5 phút trước", "3 giờ trước", "2 ngày trước", quá 7 ngày thì ghi ngày giờ. */
export function formatRelativeVi(date: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000)
  if (minutes < 1) return "Vừa xong"
  if (minutes < 60) return `${minutes} phút trước`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} giờ trước`
  const days = Math.floor(hours / 24)
  if (days <= 7) return `${days} ngày trước`
  return `${formatVnTime(date)} ${formatVnDate(date)}`
}
