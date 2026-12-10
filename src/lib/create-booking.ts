// Tạo đơn đặt sân (docs/SPEC.md mục 3.1, 3.3, 6.3).
//
// Mọi thứ nằm trong MỘT transaction:
//   1. Khóa dòng sân (SELECT ... FOR UPDATE): các request đặt cùng sân xếp hàng chạy lần lượt.
//   2. Khóa dòng khách: hai request song song của cùng một khách không cùng vượt giới hạn 3 đơn.
//   3. Chuyển các đơn chờ thanh toán đã quá hạn của sân đó (và của khách đó) sang EXPIRED.
//   4. Kiểm tra sân đang hoạt động, khóa sân (CourtBlock), giới hạn 3 đơn, trùng lịch.
//   5. Tính giá ở server và insert đơn PENDING_PAYMENT, giữ chỗ 15 phút.
// Lớp bảo vệ cuối cùng là EXCLUDE constraint "bookings_no_overlap" trong database: nếu vẫn trùng,
// database báo lỗi 23P01 và ta trả về thông báo "Khung giờ vừa có người đặt".
import "server-only"

import { writeAuditLog } from "@/lib/audit"
import { generateBookingCode } from "@/lib/booking-code"
import { MAX_ACTIVE_BOOKINGS, PAYMENT_HOLD_MINUTES } from "@/lib/booking-rules"
import {
  BOOKING_RULE_MESSAGES,
  type BookingRuleCode,
  checkBookingTime,
} from "@/lib/booking-validation"
import { db } from "@/lib/db"
import type { SportCode } from "@/lib/sports"
import { dayTypeOf, PricingError, quotePrice } from "@/lib/pricing"
import { toVnDateKey } from "@/lib/time"

export type CreateBookingErrorCode =
  | BookingRuleCode
  | "court_not_found"
  | "court_blocked"
  | "slot_taken"
  | "too_many_active"
  | "missing_price"
  | "user_not_found"

export type CreateBookingResult =
  | { ok: true; booking: { id: string; code: string; totalPrice: number; expiresAt: Date } }
  | { ok: false; code: CreateBookingErrorCode; message: string }

export const SLOT_TAKEN_MESSAGE = "Khung giờ vừa có người đặt, vui lòng chọn giờ khác."

const ERROR_MESSAGES: Record<Exclude<CreateBookingErrorCode, BookingRuleCode>, string> = {
  court_not_found: "Sân không tồn tại hoặc đang tạm ngưng hoạt động.",
  court_blocked: "Sân đang tạm khóa (bảo trì) trong khung giờ này, vui lòng chọn giờ khác.",
  slot_taken: SLOT_TAKEN_MESSAGE,
  too_many_active: `Bạn đang có ${MAX_ACTIVE_BOOKINGS} đơn chưa diễn ra. Mỗi tài khoản chỉ được giữ tối đa ${MAX_ACTIVE_BOOKINGS} đơn cùng lúc.`,
  missing_price: "Khung giờ này chưa có giá, vui lòng chọn giờ khác hoặc liên hệ sân.",
  user_not_found: "Tài khoản không tồn tại, vui lòng đăng nhập lại.",
}

const fail = (code: CreateBookingErrorCode): CreateBookingResult => ({
  ok: false,
  code,
  message:
    code in ERROR_MESSAGES
      ? ERROR_MESSAGES[code as keyof typeof ERROR_MESSAGES]
      : BOOKING_RULE_MESSAGES[code as BookingRuleCode],
})

/** Lỗi nghiệp vụ ném ra trong transaction để rollback, rồi đổi thành kết quả ở ngoài. */
class BookingRejected extends Error {
  constructor(readonly code: CreateBookingErrorCode) {
    super(code)
  }
}

/**
 * Mã SQLSTATE của lỗi Postgres. Prisma (driver adapter) bọc lỗi gốc trong
 * error.meta.driverAdapterError.cause.code, còn error.code là mã của Prisma (P20xx).
 */
function sqlState(error: unknown): string | null {
  const cause = (error as { meta?: { driverAdapterError?: { cause?: { code?: unknown } } } } | null)
    ?.meta?.driverAdapterError?.cause
  return typeof cause?.code === "string" ? cause.code : null
}

export function isOverlapViolation(error: unknown): boolean {
  return sqlState(error) === "23P01"
}

function isUniqueCodeViolation(error: unknown): boolean {
  // Lỗi 23505 trên chỉ mục UNIQUE "bookings_code_key".
  return sqlState(error) === "23505" && JSON.stringify(error).includes("bookings_code_key")
}

export async function createBooking(input: {
  userId: string
  courtId: string
  startAt: Date
  endAt: Date
  now?: Date
}): Promise<CreateBookingResult> {
  const { userId, courtId, startAt, endAt } = input
  const now = input.now ?? new Date()

  const ruleError = checkBookingTime(startAt, endAt, now)
  if (ruleError) return fail(ruleError)

  // Mã đơn có UNIQUE; trùng (rất hiếm) thì thử lại với mã khác.
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const booking = await db.$transaction(
        async (tx) => {
          // 1-2. Khóa sân và khách (thứ tự cố định để tránh deadlock).
          const courts = await tx.$queryRaw<{ id: string; sport: string; is_active: boolean }[]>`
            SELECT id, sport::text AS sport, is_active FROM courts WHERE id = ${courtId}::uuid FOR UPDATE`
          const court = courts[0]
          if (!court || !court.is_active) throw new BookingRejected("court_not_found")

          const users = await tx.$queryRaw<{ id: string }[]>`
            SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`
          if (users.length === 0) throw new BookingRejected("user_not_found")

          // 3. Nhả các đơn chờ thanh toán đã quá hạn của sân này và của khách này.
          const expired = await tx.$queryRaw<{ id: string }[]>`
            UPDATE bookings SET status = 'EXPIRED', updated_at = now()
            WHERE status = 'PENDING_PAYMENT' AND expires_at <= ${now}
              AND (court_id = ${courtId}::uuid OR user_id = ${userId}::uuid)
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

          // 4. Khóa sân (bảo trì) giao với khung giờ.
          const blocked = await tx.courtBlock.count({
            where: { courtId, startAt: { lt: endAt }, endAt: { gt: startAt } },
          })
          if (blocked > 0) throw new BookingRejected("court_blocked")

          // Tối đa 3 đơn đang hoạt động: chờ thanh toán còn hạn hoặc đã xác nhận, chưa kết thúc.
          const active = await tx.booking.count({
            where: {
              userId,
              endAt: { gt: now },
              OR: [{ status: "CONFIRMED" }, { status: "PENDING_PAYMENT", expiresAt: { gt: now } }],
            },
          })
          if (active >= MAX_ACTIVE_BOOKINGS) throw new BookingRejected("too_many_active")

          // Báo trùng sớm cho thông báo rõ ràng; constraint trong database vẫn là chốt chặn cuối.
          const overlapping = await tx.booking.count({
            where: {
              courtId,
              status: { in: ["PENDING_PAYMENT", "CONFIRMED"] },
              startAt: { lt: endAt },
              endAt: { gt: startAt },
            },
          })
          if (overlapping > 0) throw new BookingRejected("slot_taken")

          // 5. Tính giá ở server, không tin giá từ trình duyệt.
          const dateKey = toVnDateKey(startAt)
          const [rules, holiday] = await Promise.all([
            tx.priceRule.findMany({
              where: { sport: court.sport as SportCode, OR: [{ courtId: null }, { courtId }] },
            }),
            tx.holiday.findUnique({
              where: { date: new Date(`${dateKey}T00:00:00.000Z`) },
              select: { id: true },
            }),
          ])
          let total: number
          try {
            total = quotePrice({
              court: { id: court.id, sport: court.sport },
              startAt,
              endAt,
              rules,
              holidayDateKeys: holiday ? [dateKey] : [],
            }).total
          } catch (error) {
            if (error instanceof PricingError && error.code === "missing_rule") {
              console.error("[booking] thiếu quy tắc giá", {
                courtId,
                dayType: dayTypeOf(dateKey, holiday ? [dateKey] : []),
                missing: error.missingMinutes,
              })
              throw new BookingRejected("missing_price")
            }
            throw error
          }

          const expiresAt = new Date(now.getTime() + PAYMENT_HOLD_MINUTES * 60_000)
          const created = await tx.booking.create({
            data: {
              code: generateBookingCode(),
              userId,
              courtId,
              startAt,
              endAt,
              status: "PENDING_PAYMENT",
              totalPrice: total,
              expiresAt,
              source: "ONLINE",
              createdById: userId,
            },
            select: { id: true, code: true, totalPrice: true, expiresAt: true },
          })

          await writeAuditLog(
            {
              actorId: userId,
              action: "booking.create",
              entityType: "booking",
              entityId: created.id,
              after: {
                code: created.code,
                courtId,
                startAt: startAt.toISOString(),
                endAt: endAt.toISOString(),
                totalPrice: total,
                status: "PENDING_PAYMENT",
              },
            },
            tx
          )

          return { ...created, expiresAt }
        },
        { timeout: 15_000, maxWait: 10_000 }
      )
      return { ok: true, booking }
    } catch (error) {
      if (error instanceof BookingRejected) return fail(error.code)
      if (isOverlapViolation(error)) return fail("slot_taken")
      if (isUniqueCodeViolation(error) && attempt < 2) continue
      throw error
    }
  }
  throw new Error("Không tạo được mã đơn sau nhiều lần thử")
}
