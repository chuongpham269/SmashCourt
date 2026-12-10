import "server-only"

import type { Prisma } from "@/generated/prisma/client"
import { isBookingCode } from "@/lib/booking-code"
import { type AuditRow, type BookingTab, BOOKINGS_PAGE_SIZE } from "@/lib/booking-history"
import { db } from "@/lib/db"

/**
 * Điều kiện từng tab. Phải khớp với bookingTabOf() trong booking-history.ts
 * (test tích hợp kiểm tra điều này).
 */
export function tabWhere(tab: BookingTab, now: Date): Prisma.BookingWhereInput {
  switch (tab) {
    case "sap-toi":
      return {
        endAt: { gt: now },
        OR: [{ status: "CONFIRMED" }, { status: "PENDING_PAYMENT", expiresAt: { gt: now } }],
      }
    case "da-qua":
      return { status: "CONFIRMED", endAt: { lte: now } }
    case "da-huy":
      return {
        OR: [
          {
            status: {
              in: [
                "EXPIRED",
                "PAYMENT_FAILED",
                "CANCELLED_REFUND_PENDING",
                "REFUNDED",
                "CANCELLED_BY_ADMIN",
              ],
            },
          },
          {
            status: "PENDING_PAYMENT",
            OR: [{ expiresAt: null }, { expiresAt: { lte: now } }, { endAt: { lte: now } }],
          },
        ],
      }
  }
}

const TAB_ORDER: Record<BookingTab, Prisma.BookingOrderByWithRelationInput[]> = {
  "sap-toi": [{ startAt: "asc" }],
  "da-qua": [{ startAt: "desc" }],
  "da-huy": [{ createdAt: "desc" }],
}

/** Một trang đơn của khách trong một tab, kèm số đơn của từng tab. */
export async function listUserBookings(input: {
  userId: string
  tab: BookingTab
  page: number
  now: Date
}) {
  const { userId, tab, now } = input
  const where = { userId, ...tabWhere(tab, now) }
  const [counts, total] = await Promise.all([
    Promise.all(
      (["sap-toi", "da-qua", "da-huy"] as const).map(async (t) => [
        t,
        await db.booking.count({ where: { userId, ...tabWhere(t, now) } }),
      ])
    ),
    db.booking.count({ where }),
  ])
  const pageCount = Math.max(1, Math.ceil(total / BOOKINGS_PAGE_SIZE))
  const page = Math.min(input.page, pageCount)
  const bookings = await db.booking.findMany({
    where,
    orderBy: TAB_ORDER[tab],
    skip: (page - 1) * BOOKINGS_PAGE_SIZE,
    take: BOOKINGS_PAGE_SIZE,
    include: {
      court: { select: { id: true, name: true, sport: true } },
      review: { select: { rating: true } },
    },
  })
  return {
    bookings,
    page,
    pageCount,
    total,
    counts: Object.fromEntries(counts) as Record<BookingTab, number>,
  }
}

/** Đơn của chính khách này theo mã đơn; đơn của người khác coi như không tồn tại. */
export async function getUserBookingByCode(userId: string, code: string) {
  const normalized = code.toUpperCase()
  if (!isBookingCode(normalized)) return null
  const booking = await db.booking.findUnique({
    where: { code: normalized },
    include: {
      court: { select: { id: true, name: true, sport: true } },
      review: { select: { rating: true, comment: true, isHidden: true, createdAt: true } },
      payments: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          provider: true,
          status: true,
          amount: true,
          txnRef: true,
          providerTxnNo: true,
          rawData: true,
          paidAt: true,
          createdAt: true,
        },
      },
    },
  })
  if (!booking || booking.userId !== userId) return null
  return booking
}

/** Nhật ký của đơn và của các giao dịch thuộc đơn, để dựng lịch sử trạng thái. */
export async function getBookingAuditRows(
  bookingId: string,
  paymentIds: string[]
): Promise<AuditRow[]> {
  return db.auditLog.findMany({
    where: {
      OR: [
        { entityType: "booking", entityId: bookingId },
        ...(paymentIds.length > 0 ? [{ entityType: "payment", entityId: { in: paymentIds } }] : []),
      ],
    },
    orderBy: { createdAt: "asc" },
    select: { action: true, entityType: true, createdAt: true, actorId: true, after: true },
  })
}
