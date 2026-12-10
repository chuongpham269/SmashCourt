// Lưới lịch trống (docs/SPEC.md mục 3.1). Hàm thuần: nhận dữ liệu đã đọc từ database và thời điểm
// hiện tại, trả về trạng thái từng ô 30 phút của từng sân. Dùng chung cho trang /dat-san,
// API /api/availability và (bước 8) kiểm tra lựa chọn trước khi tạo đơn.

import {
  CLOSE_MINUTE,
  MAX_DAYS_AHEAD,
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  MIN_LEAD_MINUTES,
  OPEN_MINUTE,
  SLOT_MINUTES,
} from "@/lib/booking-rules"
import {
  type DayTypeCode,
  dayTypeOf,
  type PriceRuleRow,
  resolveSlotRule,
  slotPrice,
} from "@/lib/pricing"
import { addDaysToDateKey, diffDateKeys, toVnDateKey, vnDateTime } from "@/lib/time"

export type CellState = "free" | "booked" | "blocked"

export type AvailabilityCell = {
  /** Phút trong ngày (giờ Việt Nam) của ô, ví dụ 420 = 07:00. */
  start: number
  state: CellState
  /** Đã qua hoặc còn dưới 1 giờ nữa: không đặt được (giao diện làm mờ). */
  tooSoon: boolean
  /** Giá mỗi giờ của ô; null nếu chưa có giá (không đặt được). */
  pricePerHour: number | null
  /** Nằm ngoài bộ lọc giờ/giá khách đang chọn (chỉ có ở phía giao diện). */
  filteredOut?: boolean
}

export type AvailabilityCourt = { id: string; name: string; cells: AvailabilityCell[] }

export type AvailabilityGrid = {
  date: string
  dayType: DayTypeCode
  /** Giờ bắt đầu của các cột (07:00, 07:30, ..., 21:30). */
  slotStarts: number[]
  courts: AvailabilityCourt[]
}

/** Đơn đang chiếm sân. Đơn PENDING_PAYMENT đã quá hạn thanh toán không chiếm sân. */
export type BookingInterval = {
  courtId: string
  startAt: Date
  endAt: Date
  status: string
  expiresAt: Date | null
}

export type BlockInterval = { courtId: string; startAt: Date; endAt: Date }

export const SLOT_STARTS: number[] = Array.from(
  { length: (CLOSE_MINUTE - OPEN_MINUTE) / SLOT_MINUTES },
  (_, i) => OPEN_MINUTE + i * SLOT_MINUTES
)

export const MAX_SLOTS = MAX_DURATION_MINUTES / SLOT_MINUTES
export const MIN_SLOTS = MIN_DURATION_MINUTES / SLOT_MINUTES

/** Đơn còn giữ sân: CONFIRMED, hoặc PENDING_PAYMENT chưa quá hạn thanh toán. */
export function isBlockingBooking(booking: BookingInterval, now: Date): boolean {
  if (booking.status === "CONFIRMED") return true
  if (booking.status === "PENDING_PAYMENT") {
    return booking.expiresAt !== null && booking.expiresAt > now
  }
  return false
}

const overlaps = (aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) =>
  aStart < bEnd && bStart < aEnd

/** Các ngày được phép xem/đặt: hôm nay đến hôm nay + 7 (theo lịch Việt Nam). */
export function bookableDateKeys(now: Date): string[] {
  const today = toVnDateKey(now)
  return Array.from({ length: MAX_DAYS_AHEAD + 1 }, (_, i) => addDaysToDateKey(today, i))
}

export function isBookableDate(dateKey: string, now: Date): boolean {
  const diff = diffDateKeys(toVnDateKey(now), dateKey)
  return diff >= 0 && diff <= MAX_DAYS_AHEAD
}

/** Ô bắt đầu lúc `minute` của ngày đó đã qua hoặc còn dưới MIN_LEAD_MINUTES phút nữa. */
export function isTooSoon(dateKey: string, minute: number, now: Date): boolean {
  return vnDateTime(dateKey, minute).getTime() < now.getTime() + MIN_LEAD_MINUTES * 60_000
}

export function buildAvailabilityGrid(input: {
  date: string
  now: Date
  courts: { id: string; name: string; sport: string }[]
  bookings: BookingInterval[]
  blocks: BlockInterval[]
  rules: PriceRuleRow[]
  holidayDateKeys: Iterable<string>
}): AvailabilityGrid {
  const { date, now } = input
  const dayType = dayTypeOf(date, input.holidayDateKeys)
  const activeBookings = input.bookings.filter((b) => isBlockingBooking(b, now))

  const courts = input.courts.map((court) => {
    const courtBookings = activeBookings.filter((b) => b.courtId === court.id)
    const courtBlocks = input.blocks.filter((b) => b.courtId === court.id)
    const cells = SLOT_STARTS.map((start): AvailabilityCell => {
      const cellStart = vnDateTime(date, start)
      const cellEnd = vnDateTime(date, start + SLOT_MINUTES)
      const blocked = courtBlocks.some((b) => overlaps(cellStart, cellEnd, b.startAt, b.endAt))
      const booked = courtBookings.some((b) => overlaps(cellStart, cellEnd, b.startAt, b.endAt))
      const resolved = resolveSlotRule(input.rules, court, dayType, start)
      return {
        start,
        state: blocked ? "blocked" : booked ? "booked" : "free",
        tooSoon: isTooSoon(date, start, now),
        pricePerHour: resolved?.rule.pricePerHour ?? null,
      }
    })
    return { id: court.id, name: court.name, cells }
  })

  return { date, dayType, slotStarts: SLOT_STARTS, courts }
}

/** Ô có chọn được không (trống, còn đủ thời gian, có giá). */
export function isSelectable(cell: AvailabilityCell): boolean {
  return cell.state === "free" && !cell.tooSoon && cell.pricePerHour !== null && !cell.filteredOut
}

export type GridFilters = {
  /** Khoảng giờ mong muốn [fromMinute, toMinute). */
  fromMinute: number
  toMinute: number
  /** Khoảng giá mỗi giờ; null là không giới hạn. */
  priceMin: number | null
  priceMax: number | null
}

export const DEFAULT_FILTERS: GridFilters = {
  fromMinute: OPEN_MINUTE,
  toMinute: CLOSE_MINUTE,
  priceMin: null,
  priceMax: null,
}

/** Đánh dấu các ô ngoài khoảng giờ hoặc khoảng giá khách chọn: không chọn được. */
export function applyFilters(grid: AvailabilityGrid, filters: GridFilters): AvailabilityGrid {
  const { fromMinute, toMinute, priceMin, priceMax } = filters
  return {
    ...grid,
    courts: grid.courts.map((court) => ({
      ...court,
      cells: court.cells.map((cell) => {
        const outOfTime = cell.start < fromMinute || cell.start + SLOT_MINUTES > toMinute
        const price = cell.pricePerHour
        const outOfPrice =
          price !== null &&
          ((priceMin !== null && price < priceMin) || (priceMax !== null && price > priceMax))
        return outOfTime || outOfPrice ? { ...cell, filteredOut: true } : cell
      }),
    })),
  }
}

export type Selection = { courtId: string; start: number; end: number }

export type SelectionCheck =
  { ok: true; cells: AvailabilityCell[]; total: number } | { ok: false; reason: string }

/** Kiểm tra một lựa chọn trên lưới: liên tiếp, 1 đến 4 ô, cùng một sân, mọi ô đều chọn được. */
export function checkSelection(grid: AvailabilityGrid, selection: Selection): SelectionCheck {
  const { courtId, start, end } = selection
  const court = grid.courts.find((c) => c.id === courtId)
  if (!court) return { ok: false, reason: "Sân không có trong lịch." }
  if (start % SLOT_MINUTES !== 0 || end % SLOT_MINUTES !== 0 || end <= start) {
    return { ok: false, reason: "Giờ đã chọn không hợp lệ." }
  }
  const count = (end - start) / SLOT_MINUTES
  if (count < MIN_SLOTS || count > MAX_SLOTS) {
    return {
      ok: false,
      reason: `Thời lượng từ ${MIN_DURATION_MINUTES} phút đến ${MAX_DURATION_MINUTES / 60} giờ.`,
    }
  }
  const cells = court.cells.filter((c) => c.start >= start && c.start < end)
  if (cells.length !== count) return { ok: false, reason: "Ngoài giờ mở cửa 07:00–22:00." }
  if (!cells.every(isSelectable)) {
    return { ok: false, reason: "Có khung giờ đã được đặt, bị khóa hoặc đã quá hạn đặt." }
  }
  const total = cells.reduce((sum, c) => sum + slotPrice(c.pricePerHour!), 0)
  return { ok: true, cells, total: Math.round(total) }
}

/**
 * Lựa chọn mới khi khách bấm vào một ô (dùng cho bấm từng ô trên mobile và kéo chuột trên desktop).
 * - Chưa chọn gì, hoặc bấm sân khác: chọn đúng ô đó.
 * - Bấm cùng sân: mở rộng thành đoạn liên tiếp từ ô đầu tới ô vừa bấm, nếu hợp lệ (tối đa 4 ô,
 *   mọi ô chọn được); không hợp lệ thì bắt đầu lại từ ô vừa bấm.
 * - Bấm lại ô duy nhất đang chọn: bỏ chọn.
 */
export function nextSelection(
  grid: AvailabilityGrid,
  current: Selection | null,
  courtId: string,
  minute: number
): Selection | null {
  const single: Selection = { courtId, start: minute, end: minute + SLOT_MINUTES }
  const cell = grid.courts.find((c) => c.id === courtId)?.cells.find((c) => c.start === minute)
  if (!cell || !isSelectable(cell)) return current

  if (!current || current.courtId !== courtId) return single
  if (current.start === minute && current.end === minute + SLOT_MINUTES) return null

  const extended: Selection = {
    courtId,
    start: Math.min(current.start, minute),
    end: Math.max(current.end, minute + SLOT_MINUTES),
  }
  return checkSelection(grid, extended).ok ? extended : single
}

/** Lựa chọn khi kéo chuột từ ô `anchor` tới ô `minute` trên cùng một sân. Không hợp lệ thì null. */
export function dragSelection(
  grid: AvailabilityGrid,
  courtId: string,
  anchor: number,
  minute: number
): Selection | null {
  const selection: Selection = {
    courtId,
    start: Math.min(anchor, minute),
    end: Math.max(anchor, minute) + SLOT_MINUTES,
  }
  return checkSelection(grid, selection).ok ? selection : null
}
