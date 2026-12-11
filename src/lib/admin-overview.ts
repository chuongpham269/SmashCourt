// Số liệu nhanh cho trang /admin (docs/SPEC.md mục 3.7).
import "server-only"

import { db } from "@/lib/db"
import { addDaysToDateKey, toVnDateKey, vnStartOfDay } from "@/lib/time"

const bookingSelect = {
  code: true,
  startAt: true,
  endAt: true,
  totalPrice: true,
  guestName: true,
  guestPhone: true,
  cancelledAt: true,
  court: { select: { name: true, sport: true } },
  user: { select: { name: true, email: true, phone: true } },
} as const

export async function getAdminOverview(now: Date) {
  const today = toVnDateKey(now)
  const dayStart = vnStartOfDay(today)
  const dayEnd = vnStartOfDay(addDaysToDateKey(today, 1))
  const todayWhere = { status: "CONFIRMED" as const, startAt: { gte: dayStart, lt: dayEnd } }

  const [todayStats, refundPendingCount, refundPending, upcoming] = await Promise.all([
    // Doanh thu hôm nay: cùng quy ước với báo cáo (đơn đã xác nhận, ngày chơi hôm nay).
    db.booking.aggregate({ where: todayWhere, _sum: { totalPrice: true }, _count: true }),
    db.booking.count({ where: { status: "CANCELLED_REFUND_PENDING" } }),
    db.booking.findMany({
      where: { status: "CANCELLED_REFUND_PENDING" },
      orderBy: { cancelledAt: "asc" },
      take: 10,
      select: bookingSelect,
    }),
    // Đơn sắp diễn ra: đang chơi hoặc chưa tới giờ, gần nhất trước.
    db.booking.findMany({
      where: { status: "CONFIRMED", endAt: { gt: now } },
      orderBy: { startAt: "asc" },
      take: 8,
      select: bookingSelect,
    }),
  ])

  return {
    todayRevenue: todayStats._sum.totalPrice ?? 0,
    todayBookings: todayStats._count,
    refundPendingCount,
    refundPending,
    upcoming,
  }
}

export type OverviewBooking = Awaited<ReturnType<typeof getAdminOverview>>["upcoming"][number]

export function customerOf(b: OverviewBooking) {
  return {
    name: b.user?.name ?? b.guestName ?? "Khách lẻ",
    contact: [b.user?.email, b.user?.phone ?? b.guestPhone].filter(Boolean).join(" · "),
  }
}
