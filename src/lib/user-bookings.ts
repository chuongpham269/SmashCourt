import "server-only"

import { isBookingCode } from "@/lib/booking-code"
import { db } from "@/lib/db"

/** Đơn của chính khách này theo mã đơn; đơn của người khác coi như không tồn tại. */
export async function getUserBookingByCode(userId: string, code: string) {
  const normalized = code.toUpperCase()
  if (!isBookingCode(normalized)) return null
  const booking = await db.booking.findUnique({
    where: { code: normalized },
    include: {
      court: { select: { id: true, name: true, sport: true } },
      // Giao dịch gần nhất đã có kết quả, để báo khách lần trước thất bại.
      payments: {
        where: { status: { not: "PENDING" } },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { status: true, rawData: true },
      },
    },
  })
  if (!booking || booking.userId !== userId) return null
  return booking
}
