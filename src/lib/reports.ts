// Báo cáo, thống kê cho admin (docs/SPEC.md mục 3.7). Tổng hợp bằng SQL ở server.
//
// Quy ước:
// - Chỉ tính đơn CONFIRMED. Đơn đã hoàn tiền (REFUNDED), chờ hoàn (CANCELLED_REFUND_PENDING),
//   hủy, hết hạn... không tính vào doanh thu, giờ đã đặt, giờ cao điểm hay khách thân thiết.
// - Mọi thứ tính theo NGÀY CHƠI (start_at, giờ Việt Nam), không theo ngày đặt.
// - Tỉ lệ lấp đầy = giờ đã đặt / (giờ mở cửa 07:00–22:00 mỗi ngày − giờ khóa sân trong giờ mở
//   cửa). Lịch khóa chồng nhau chỉ trừ một lần.
import "server-only"

import { Prisma } from "@/generated/prisma/client"
import { CLOSE_MINUTE, OPEN_MINUTE, SLOT_MINUTES } from "@/lib/booking-rules"
import { db } from "@/lib/db"
import { eachDay, eachMonth, type ReportRange } from "@/lib/report-params"
import type { SportCode } from "@/lib/sports"
import { addDaysToDateKey, vnStartOfDay } from "@/lib/time"

const TZ = "Asia/Ho_Chi_Minh"

export type ReportScope = ReportRange & {
  sport: SportCode | null
  /** Chỉ dùng cho test: giới hạn trong vài sân. */
  courtIds?: string[]
}

export type DayRevenue = { date: string; revenue: number; bookings: number; hours: number }
export type MonthRevenue = { month: string; revenue: number; bookings: number }
export type CourtOccupancy = {
  courtId: string
  courtName: string
  sport: SportCode
  bookedHours: number
  availableHours: number
  blockedHours: number
  /** 0..1, null khi sân không có giờ mở nào (khóa cả kỳ). */
  rate: number | null
}
export type SportOccupancy = Omit<CourtOccupancy, "courtId" | "courtName"> & { courts: number }
export type HeatCell = { dow: number; hour: number; hours: number }
export type TopCustomer = {
  key: string
  name: string
  email: string | null
  phone: string | null
  guest: boolean
  bookings: number
  hours: number
  spent: number
}
export type ReportSummary = {
  revenue: number
  bookings: number
  hours: number
  occupancy: number | null
  customers: number
  /** Tham khảo: tiền đã hoàn và đang chờ hoàn của các đơn trong kỳ. */
  refunded: number
  refundPending: number
}
export type Report = {
  scope: ReportScope
  summary: ReportSummary
  byDay: DayRevenue[]
  byMonth: MonthRevenue[]
  courts: CourtOccupancy[]
  sports: SportOccupancy[]
  heatmap: HeatCell[]
  topCustomers: TopCustomer[]
}

/** Điều kiện chung: đơn có ngày chơi trong kỳ, đúng môn/sân. `b` là bookings, `c` là courts. */
function bookingWhere(scope: ReportScope, statuses: string[]) {
  const start = vnStartOfDay(scope.from)
  const end = vnStartOfDay(addDaysToDateKey(scope.to, 1))
  return Prisma.sql`
    b.start_at >= ${start} AND b.start_at < ${end}
    AND b.status::text IN (${Prisma.join(statuses)})
    ${scope.sport ? Prisma.sql`AND c.sport::text = ${scope.sport}` : Prisma.empty}
    ${scope.courtIds ? Prisma.sql`AND c.id::text IN (${Prisma.join(scope.courtIds)})` : Prisma.empty}`
}

const round1 = (n: number) => Math.round(n * 10) / 10

export async function getRevenueByDay(scope: ReportScope): Promise<DayRevenue[]> {
  const rows = await db.$queryRaw<
    { day: string; revenue: number; bookings: number; minutes: number }[]
  >`
    SELECT to_char(b.start_at AT TIME ZONE ${TZ}, 'YYYY-MM-DD') AS day,
           SUM(b.total_price)::float8 AS revenue,
           COUNT(*)::int AS bookings,
           SUM(EXTRACT(EPOCH FROM b.end_at - b.start_at) / 60)::float8 AS minutes
    FROM bookings b JOIN courts c ON c.id = b.court_id
    WHERE ${bookingWhere(scope, ["CONFIRMED"])}
    GROUP BY 1`
  const map = new Map(rows.map((r) => [r.day, r]))
  return eachDay(scope.from, scope.to).map((date) => {
    const r = map.get(date)
    return {
      date,
      revenue: r?.revenue ?? 0,
      bookings: r?.bookings ?? 0,
      hours: round1((r?.minutes ?? 0) / 60),
    }
  })
}

/** Doanh thu theo tháng: cộng từ theo ngày (đã lọc đúng kỳ). */
export function revenueByMonth(byDay: DayRevenue[], range: ReportRange): MonthRevenue[] {
  const totals = new Map(
    eachMonth(range.from, range.to).map((m) => [m, { revenue: 0, bookings: 0 }])
  )
  for (const d of byDay) {
    const t = totals.get(d.date.slice(0, 7))
    if (t) {
      t.revenue += d.revenue
      t.bookings += d.bookings
    }
  }
  return [...totals].map(([month, t]) => ({ month, ...t }))
}

export async function getOccupancy(scope: ReportScope): Promise<CourtOccupancy[]> {
  const start = vnStartOfDay(scope.from)
  const end = vnStartOfDay(addDaysToDateKey(scope.to, 1))
  const rows = await db.$queryRaw<
    {
      court_id: string
      court_name: string
      sport: SportCode
      booked: number
      open: number
      blocked: number
    }[]
  >`
    WITH days AS (
      SELECT d::date AS day FROM generate_series(${scope.from}::date, ${scope.to}::date, interval '1 day') d
    ),
    scoped AS (
      SELECT c.id, c.name, c.sport, c.sort_order FROM courts c
      WHERE TRUE
        ${scope.sport ? Prisma.sql`AND c.sport::text = ${scope.sport}` : Prisma.empty}
        ${scope.courtIds ? Prisma.sql`AND c.id::text IN (${Prisma.join(scope.courtIds)})` : Prisma.empty}
        -- Sân đang mở, hoặc đã ẩn nhưng vẫn có đơn trong kỳ.
        AND (c.is_active OR EXISTS (
          SELECT 1 FROM bookings b WHERE b.court_id = c.id AND b.status = 'CONFIRMED'
            AND b.start_at >= ${start} AND b.start_at < ${end}))
    ),
    windows AS (
      SELECT s.id AS court_id,
             (d.day + make_interval(mins => ${OPEN_MINUTE})) AT TIME ZONE ${TZ} AS ws,
             (d.day + make_interval(mins => ${CLOSE_MINUTE})) AT TIME ZONE ${TZ} AS we
      FROM scoped s CROSS JOIN days d
    ),
    blocked AS (
      -- Gộp các lịch khóa chồng nhau (range_agg) rồi mới cộng thời lượng.
      SELECT court_id,
             COALESCE(SUM(EXTRACT(EPOCH FROM upper(r) - lower(r)) / 60), 0) AS minutes
      FROM (
        SELECT w.court_id,
               unnest(range_agg(tstzrange(GREATEST(w.ws, k.start_at), LEAST(w.we, k.end_at)))) AS r
        FROM windows w
        JOIN court_blocks k ON k.court_id = w.court_id AND k.start_at < w.we AND k.end_at > w.ws
        GROUP BY w.court_id
      ) merged
      GROUP BY court_id
    ),
    booked AS (
      SELECT b.court_id, SUM(EXTRACT(EPOCH FROM b.end_at - b.start_at) / 60) AS minutes
      FROM bookings b
      WHERE b.status = 'CONFIRMED' AND b.start_at >= ${start} AND b.start_at < ${end}
        AND b.court_id IN (SELECT id FROM scoped)
      GROUP BY b.court_id
    )
    SELECT s.id::text AS court_id, s.name AS court_name, s.sport::text AS sport,
           COALESCE(bk.minutes, 0)::float8 AS booked,
           ((SELECT COUNT(*) FROM days) * ${CLOSE_MINUTE - OPEN_MINUTE})::float8 AS open,
           COALESCE(bl.minutes, 0)::float8 AS blocked
    FROM scoped s
    LEFT JOIN booked bk ON bk.court_id = s.id
    LEFT JOIN blocked bl ON bl.court_id = s.id
    ORDER BY s.sport, s.sort_order, s.name`
  return rows.map((r) => {
    const available = Math.max(0, r.open - r.blocked)
    return {
      courtId: r.court_id,
      courtName: r.court_name,
      sport: r.sport,
      bookedHours: round1(r.booked / 60),
      availableHours: round1(available / 60),
      blockedHours: round1(r.blocked / 60),
      // Đơn đã xác nhận trước khi khóa sân có thể nằm trong giờ khóa: giới hạn tối đa 100%.
      rate: available > 0 ? Math.min(1, r.booked / available) : null,
    }
  })
}

/** Lấp đầy theo môn: cộng giờ của các sân trong môn rồi mới chia (không lấy trung bình tỉ lệ). */
export function occupancyBySport(courts: CourtOccupancy[]): SportOccupancy[] {
  const map = new Map<SportCode, SportOccupancy>()
  for (const c of courts) {
    const s = map.get(c.sport) ?? {
      sport: c.sport,
      courts: 0,
      bookedHours: 0,
      availableHours: 0,
      blockedHours: 0,
      rate: null,
    }
    s.courts += 1
    s.bookedHours += c.bookedHours
    s.availableHours += c.availableHours
    s.blockedHours += c.blockedHours
    map.set(c.sport, s)
  }
  return [...map.values()].map((s) => ({
    ...s,
    bookedHours: round1(s.bookedHours),
    availableHours: round1(s.availableHours),
    blockedHours: round1(s.blockedHours),
    rate: s.availableHours > 0 ? Math.min(1, s.bookedHours / s.availableHours) : null,
  }))
}

/** Giờ đã đặt theo thứ (0 = Chủ nhật) x giờ trong ngày, chia mỗi đơn thành các ô 30 phút. */
export async function getHeatmap(scope: ReportScope): Promise<HeatCell[]> {
  const rows = await db.$queryRaw<{ dow: number; hour: number; slots: number }[]>`
    SELECT (EXTRACT(ISODOW FROM s AT TIME ZONE ${TZ})::int % 7) AS dow,
           EXTRACT(HOUR FROM s AT TIME ZONE ${TZ})::int AS hour,
           COUNT(*)::int AS slots
    FROM bookings b
    JOIN courts c ON c.id = b.court_id
    CROSS JOIN LATERAL generate_series(
      b.start_at, b.end_at - make_interval(mins => ${SLOT_MINUTES}), make_interval(mins => ${SLOT_MINUTES})
    ) AS s
    WHERE ${bookingWhere(scope, ["CONFIRMED"])}
    GROUP BY 1, 2`
  return rows.map((r) => ({ dow: r.dow, hour: r.hour, hours: (r.slots * SLOT_MINUTES) / 60 }))
}

/** Top 10 khách thân thiết: nhiều lượt nhất, bằng nhau thì chi nhiều hơn xếp trước. */
export async function getTopCustomers(scope: ReportScope, limit = 10): Promise<TopCustomer[]> {
  const rows = await db.$queryRaw<
    {
      key: string
      name: string
      email: string | null
      phone: string | null
      guest: boolean
      bookings: number
      minutes: number
      spent: number
    }[]
  >`
    SELECT COALESCE(u.id::text, 'khach-le:' || COALESCE(b.guest_phone, b.guest_name, '')) AS key,
           COALESCE(u.name, b.guest_name, 'Khách lẻ') AS name,
           u.email AS email,
           COALESCE(u.phone, b.guest_phone) AS phone,
           (u.id IS NULL) AS guest,
           COUNT(*)::int AS bookings,
           SUM(EXTRACT(EPOCH FROM b.end_at - b.start_at) / 60)::float8 AS minutes,
           SUM(b.total_price)::float8 AS spent
    FROM bookings b
    JOIN courts c ON c.id = b.court_id
    LEFT JOIN users u ON u.id = b.user_id
    WHERE ${bookingWhere(scope, ["CONFIRMED"])}
    GROUP BY 1, 2, 3, 4, 5
    ORDER BY bookings DESC, spent DESC, name ASC
    LIMIT ${limit}`
  return rows.map((r) => ({
    key: r.key,
    name: r.name,
    email: r.email,
    phone: r.phone,
    guest: r.guest,
    bookings: r.bookings,
    hours: round1(r.minutes / 60),
    spent: r.spent,
  }))
}

async function getSideTotals(scope: ReportScope) {
  const [row] = await db.$queryRaw<{ refunded: number; pending: number; customers: number }[]>`
    SELECT
      COALESCE(SUM(b.total_price) FILTER (WHERE b.status = 'REFUNDED'), 0)::float8 AS refunded,
      COALESCE(SUM(b.total_price) FILTER (WHERE b.status = 'CANCELLED_REFUND_PENDING'), 0)::float8 AS pending,
      COUNT(DISTINCT COALESCE(b.user_id::text, b.guest_phone, b.guest_name))
        FILTER (WHERE b.status = 'CONFIRMED')::int AS customers
    FROM bookings b JOIN courts c ON c.id = b.court_id
    WHERE ${bookingWhere(scope, ["CONFIRMED", "REFUNDED", "CANCELLED_REFUND_PENDING"])}`
  return row
}

export async function getReport(scope: ReportScope): Promise<Report> {
  const [byDay, courts, heatmap, topCustomers, side] = await Promise.all([
    getRevenueByDay(scope),
    getOccupancy(scope),
    getHeatmap(scope),
    getTopCustomers(scope),
    getSideTotals(scope),
  ])
  const sports = occupancyBySport(courts)
  const booked = courts.reduce((s, c) => s + c.bookedHours, 0)
  const available = courts.reduce((s, c) => s + c.availableHours, 0)
  return {
    scope,
    summary: {
      revenue: byDay.reduce((s, d) => s + d.revenue, 0),
      bookings: byDay.reduce((s, d) => s + d.bookings, 0),
      hours: round1(byDay.reduce((s, d) => s + d.hours, 0)),
      occupancy: available > 0 ? Math.min(1, booked / available) : null,
      customers: side.customers,
      refunded: side.refunded,
      refundPending: side.pending,
    },
    byDay,
    byMonth: revenueByMonth(byDay, scope),
    courts,
    sports,
    heatmap,
    topCustomers,
  }
}
