// Bộ lọc và lựa chọn của trang /dat-san được lưu trên URL, để chia sẻ link, tải lại trang hay
// đăng nhập xong vẫn giữ nguyên. Tham số:
//   mon=cau-long | tennis | pickleball   môn
//   ngay=2027-01-04                       ngày (hôm nay đến +7)
//   tu=08:00  den=12:00                   khoảng giờ mong muốn
//   giatu=100000  giaden=200000           khoảng giá mỗi giờ (VND)
//   san=<id sân>  bd=18:00  kt=19:30      ô đang chọn (sân, giờ bắt đầu, giờ kết thúc)
// Giá trị sai thì bỏ qua và dùng mặc định, không báo lỗi.

import { DEFAULT_FILTERS, type GridFilters, isBookableDate } from "@/lib/availability"
import { CLOSE_MINUTE, OPEN_MINUTE, SLOT_MINUTES } from "@/lib/booking-rules"
import { sportBySlug, type SportSlug } from "@/lib/sports"
import { formatMinuteOfDay, isValidDateKey, toVnDateKey } from "@/lib/time"

export type BookingSearchState = {
  sport: SportSlug | null
  date: string
  filters: GridFilters
  courtId: string | null
  start: number | null
  end: number | null
}

type RawParams = Record<string, string | string[] | undefined>

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/** "18:30" -> 1110. Chỉ nhận giờ trong khoảng mở cửa và theo bước 30 phút. */
export function parseTimeParam(value: string | undefined): number | null {
  const match = value ? /^(\d{1,2}):(\d{2})$/.exec(value) : null
  if (!match) return null
  const minute = Number(match[1]) * 60 + Number(match[2])
  if (minute < OPEN_MINUTE || minute > CLOSE_MINUTE || minute % SLOT_MINUTES !== 0) return null
  return minute
}

function parsePriceParam(value: string | undefined): number | null {
  if (!value || !/^\d{1,9}$/.test(value)) return null
  return Number(value)
}

export function parseBookingSearchParams(raw: RawParams, now: Date): BookingSearchState {
  const sport = sportBySlug(first(raw.mon))?.slug ?? null

  const today = toVnDateKey(now)
  const dateParam = first(raw.ngay)
  const date =
    dateParam && isValidDateKey(dateParam) && isBookableDate(dateParam, now) ? dateParam : today

  let fromMinute = parseTimeParam(first(raw.tu)) ?? DEFAULT_FILTERS.fromMinute
  let toMinute = parseTimeParam(first(raw.den)) ?? DEFAULT_FILTERS.toMinute
  if (toMinute <= fromMinute) {
    fromMinute = DEFAULT_FILTERS.fromMinute
    toMinute = DEFAULT_FILTERS.toMinute
  }

  let priceMin = parsePriceParam(first(raw.giatu))
  let priceMax = parsePriceParam(first(raw.giaden))
  if (priceMin !== null && priceMax !== null && priceMin > priceMax) {
    ;[priceMin, priceMax] = [priceMax, priceMin]
  }

  const courtParam = first(raw.san)
  const courtId = courtParam && /^[0-9a-f-]{36}$/i.test(courtParam) ? courtParam : null
  const start = parseTimeParam(first(raw.bd))
  const end = parseTimeParam(first(raw.kt))
  const hasRange = courtId !== null && start !== null && end !== null && end > start

  return {
    sport,
    date,
    filters: { fromMinute, toMinute, priceMin, priceMax },
    courtId,
    start: hasRange ? start : null,
    end: hasRange ? end : null,
  }
}

/** Dựng URL /dat-san từ trạng thái; chỉ ghi các tham số khác mặc định cho gọn. */
export function bookingSearchUrl(
  state: Omit<BookingSearchState, "sport"> & { sport: SportSlug },
  today: string,
  pathname = "/dat-san"
): string {
  const params = new URLSearchParams()
  params.set("mon", state.sport)
  if (state.date !== today) params.set("ngay", state.date)
  const { fromMinute, toMinute, priceMin, priceMax } = state.filters
  if (fromMinute !== DEFAULT_FILTERS.fromMinute) params.set("tu", formatMinuteOfDay(fromMinute))
  if (toMinute !== DEFAULT_FILTERS.toMinute) params.set("den", formatMinuteOfDay(toMinute))
  if (priceMin !== null) params.set("giatu", String(priceMin))
  if (priceMax !== null) params.set("giaden", String(priceMax))
  if (state.courtId) params.set("san", state.courtId)
  if (state.courtId && state.start !== null && state.end !== null) {
    params.set("bd", formatMinuteOfDay(state.start))
    params.set("kt", formatMinuteOfDay(state.end))
  }
  return `${pathname}?${params.toString()}`
}

/** Link sang bước xác nhận đặt sân (bước 8). Luôn có ngày để không phụ thuộc "hôm nay". */
export function confirmBookingUrl(input: {
  courtId: string
  date: string
  start: number
  end: number
}): string {
  const params = new URLSearchParams({
    san: input.courtId,
    ngay: input.date,
    bd: formatMinuteOfDay(input.start),
    kt: formatMinuteOfDay(input.end),
  })
  return `/dat-san/xac-nhan?${params.toString()}`
}
