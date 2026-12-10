// Nhả các đơn chờ thanh toán đã quá 15 phút: chuyển EXPIRED, ghi nhật ký, rồi báo khách
// (thông báo + email). Được gọi mỗi phút từ /api/cron/expire-bookings.
import "server-only"

import type { Prisma } from "@/generated/prisma/client"
import { db } from "@/lib/db"
import { notify } from "@/lib/notify"

type Tx = Prisma.TransactionClient

/**
 * Chuyển đơn quá hạn sang EXPIRED trong transaction đang mở và ghi nhật ký. Trả về id các đơn
 * vừa hết hạn; người gọi tự gọi notifyExpired() SAU khi transaction commit.
 */
export async function expireOverdueInTx(
  tx: Tx,
  now: Date,
  scope?: { courtId: string; userId: string }
): Promise<string[]> {
  const expired = scope
    ? await tx.$queryRaw<{ id: string }[]>`
        UPDATE bookings SET status = 'EXPIRED', updated_at = now()
        WHERE status = 'PENDING_PAYMENT' AND expires_at <= ${now}
          AND (court_id = ${scope.courtId}::uuid OR user_id = ${scope.userId}::uuid)
        RETURNING id`
    : await tx.$queryRaw<{ id: string }[]>`
        UPDATE bookings SET status = 'EXPIRED', updated_at = now()
        WHERE status = 'PENDING_PAYMENT' AND expires_at <= ${now}
        RETURNING id`
  if (expired.length > 0) {
    await tx.auditLog.createMany({
      data: expired.map((b) => ({
        actorId: null,
        action: "booking.expire",
        entityType: "booking",
        entityId: b.id,
        before: { status: "PENDING_PAYMENT" },
        after: { status: "EXPIRED" },
      })),
    })
  }
  return expired.map((b) => b.id)
}

export function notifyExpired(bookingIds: string[]): Promise<void> {
  return notify(bookingIds.map((bookingId) => ({ kind: "booking.expired" as const, bookingId })))
}

/** Nhả mọi đơn quá hạn và báo khách. Trả về số đơn đã nhả. */
export async function expireOverdueBookings(now: Date = new Date()): Promise<number> {
  const ids = await db.$transaction((tx) => expireOverdueInTx(tx, now))
  await notifyExpired(ids)
  return ids.length
}
