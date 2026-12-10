// Tiện ích ngày giờ theo giờ Việt Nam (Asia/Ho_Chi_Minh).
//
// Việt Nam dùng cố định UTC+07:00, không có giờ mùa hè, nên tính bằng độ lệch cố định là chính xác
// và không phụ thuộc múi giờ của máy chủ (Vercel chạy UTC). Không dùng getHours()/getDate() trực tiếp
// trên Date ở server; luôn đi qua các hàm dưới đây.
//
// "dateKey" là chuỗi ngày theo lịch Việt Nam dạng "YYYY-MM-DD".

export const VN_TIME_ZONE = "Asia/Ho_Chi_Minh"
export const VN_OFFSET_MINUTES = 7 * 60

const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS
const VN_OFFSET_MS = VN_OFFSET_MINUTES * MINUTE_MS

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** Dời một thời điểm sang "giờ Việt Nam" để đọc các trường UTC như thể là giờ địa phương. */
function shiftToVn(date: Date): Date {
  return new Date(date.getTime() + VN_OFFSET_MS)
}

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

/** Kiểm tra và tách chuỗi "YYYY-MM-DD". Ném lỗi nếu ngày không hợp lệ (ví dụ 2027-02-30). */
export function parseDateKey(dateKey: string): { year: number; month: number; day: number } {
  const match = DATE_KEY_RE.exec(dateKey)
  if (!match) throw new Error(`Ngày không hợp lệ: "${dateKey}"`)
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const check = new Date(Date.UTC(year, month - 1, day))
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Ngày không hợp lệ: "${dateKey}"`)
  }
  return { year, month, day }
}

export function isValidDateKey(dateKey: string): boolean {
  try {
    parseDateKey(dateKey)
    return true
  } catch {
    return false
  }
}

/** Ngày theo lịch Việt Nam của một thời điểm, dạng "YYYY-MM-DD". */
export function toVnDateKey(date: Date): string {
  const vn = shiftToVn(date)
  return `${vn.getUTCFullYear()}-${pad(vn.getUTCMonth() + 1)}-${pad(vn.getUTCDate())}`
}

/** Số phút tính từ 00:00 giờ Việt Nam, ví dụ 07:30 -> 450. */
export function toVnMinuteOfDay(date: Date): number {
  const vn = shiftToVn(date)
  return vn.getUTCHours() * 60 + vn.getUTCMinutes()
}

/** Thứ trong tuần theo giờ Việt Nam: 0 = Chủ nhật, 1 = Thứ hai, ..., 6 = Thứ bảy. */
export function vnDayOfWeek(date: Date): number {
  return shiftToVn(date).getUTCDay()
}

/** Thứ trong tuần của một ngày "YYYY-MM-DD". */
export function dayOfWeekOfDateKey(dateKey: string): number {
  const { year, month, day } = parseDateKey(dateKey)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

/** Thời điểm (UTC) ứng với ngày Việt Nam + số phút trong ngày. Ví dụ ("2027-01-04", 420) -> 07:00 giờ VN. */
export function vnDateTime(dateKey: string, minuteOfDay: number): Date {
  const { year, month, day } = parseDateKey(dateKey)
  return new Date(Date.UTC(year, month - 1, day) + minuteOfDay * MINUTE_MS - VN_OFFSET_MS)
}

/** 00:00 giờ Việt Nam của ngày đó, dưới dạng thời điểm UTC. */
export function vnStartOfDay(dateKey: string): Date {
  return vnDateTime(dateKey, 0)
}

/** Cộng/trừ số ngày trên chuỗi ngày Việt Nam. */
export function addDaysToDateKey(dateKey: string, days: number): string {
  const { year, month, day } = parseDateKey(dateKey)
  const d = new Date(Date.UTC(year, month - 1, day) + days * DAY_MS)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

/** Số ngày từ ngày a tới ngày b (b - a). */
export function diffDateKeys(a: string, b: string): number {
  return Math.round((vnStartOfDay(b).getTime() - vnStartOfDay(a).getTime()) / DAY_MS)
}

/** Định dạng số phút trong ngày thành "HH:mm", ví dụ 450 -> "07:30". 1440 -> "24:00". */
export function formatMinuteOfDay(minuteOfDay: number): string {
  return `${pad(Math.floor(minuteOfDay / 60))}:${pad(minuteOfDay % 60)}`
}

/** "HH:mm" theo giờ Việt Nam. */
export function formatVnTime(date: Date): string {
  return formatMinuteOfDay(toVnMinuteOfDay(date))
}

/** "dd/MM/yyyy" theo giờ Việt Nam. */
export function formatVnDate(date: Date): string {
  const [year, month, day] = toVnDateKey(date).split("-")
  return `${day}/${month}/${year}`
}

const WEEKDAY_NAMES = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"]

/** Tên thứ tiếng Việt, ví dụ "Thứ hai". */
export function vnWeekdayName(dayOfWeek: number): string {
  return WEEKDAY_NAMES[dayOfWeek]
}
