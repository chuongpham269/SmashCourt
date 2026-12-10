import "server-only"

import { isBookingCode } from "@/lib/booking-code"
import { db } from "@/lib/db"

/** Đơn của chính khách này theo mã đơn; đơn của người khác coi như không tồn tại. */
export async function getUserBookingByCode(userId: string, code: string) {
  const normalized = code.toUpperCase()
  if (!isBookingCode(normalized)) return null
  const booking = await db.booking.findUnique({
    where: { code: normalized },
    include: { court: { select: { id: true, name: true, sport: true } } },
  })
  if (!booking || booking.userId !== userId) return null
  return booking
}
