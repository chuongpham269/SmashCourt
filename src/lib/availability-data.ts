// Đọc dữ liệu lịch trống từ database rồi dựng lưới bằng hàm thuần trong availability.ts.
// Không cache: lịch trống phải luôn mới (bước 10 thêm cập nhật thời gian thực).
import "server-only"

import { type AvailabilityGrid, buildAvailabilityGrid } from "@/lib/availability"
import { db } from "@/lib/db"
import type { SportCode } from "@/lib/sports"
import { addDaysToDateKey, vnStartOfDay } from "@/lib/time"

export async function getAvailability(
  sport: SportCode,
  date: string,
  now: Date = new Date()
): Promise<AvailabilityGrid> {
  const dayStart = vnStartOfDay(date)
  const dayEnd = vnStartOfDay(addDaysToDateKey(date, 1))

  const courts = await db.court.findMany({
    where: { sport, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, sport: true },
  })
  const courtIds = courts.map((c) => c.id)

  const [bookings, blocks, rules, holiday] = await Promise.all([
    db.booking.findMany({
      where: {
        courtId: { in: courtIds },
        status: { in: ["PENDING_PAYMENT", "CONFIRMED"] },
        startAt: { lt: dayEnd },
        endAt: { gt: dayStart },
      },
      select: { courtId: true, startAt: true, endAt: true, status: true, expiresAt: true },
    }),
    db.courtBlock.findMany({
      where: { courtId: { in: courtIds }, startAt: { lt: dayEnd }, endAt: { gt: dayStart } },
      select: { courtId: true, startAt: true, endAt: true },
    }),
    db.priceRule.findMany({ where: { sport } }),
    db.holiday.findUnique({
      where: { date: new Date(`${date}T00:00:00.000Z`) },
      select: { id: true },
    }),
  ])

  return buildAvailabilityGrid({
    date,
    now,
    courts,
    bookings,
    blocks,
    rules,
    holidayDateKeys: holiday ? [date] : [],
  })
}
