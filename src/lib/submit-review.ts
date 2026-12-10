// Khách gửi đánh giá cho một đơn: kiểm tra ở server đúng chủ đơn, đơn đã chơi xong, mỗi đơn
// một đánh giá (bookingId UNIQUE trong database chặn cả trường hợp gửi 2 lần cùng lúc).
import "server-only"

import { writeAuditLog } from "@/lib/audit"
import { isBookingCode } from "@/lib/booking-code"
import { db } from "@/lib/db"
import { reviewEligibility } from "@/lib/review-rules"

export type SubmitReviewResult =
  | { ok: true; courtId: string }
  | {
      ok: false
      code: "not_found" | "not_confirmed" | "not_finished" | "already_reviewed"
      message: string
    }

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const e = error as {
    code?: string
    meta?: { driverAdapterError?: { cause?: { code?: string } } }
  }
  return e.code === "P2002" || e.meta?.driverAdapterError?.cause?.code === "23505"
}

export async function submitReview(input: {
  userId: string
  bookingCode: string
  rating: number
  comment: string
  now?: Date
}): Promise<SubmitReviewResult> {
  const now = input.now ?? new Date()
  const code = input.bookingCode.toUpperCase()
  const notFound = {
    ok: false as const,
    code: "not_found" as const,
    message: "Không tìm thấy đơn đặt sân.",
  }
  if (!isBookingCode(code)) return notFound

  const booking = await db.booking.findUnique({
    where: { code },
    select: {
      id: true,
      userId: true,
      courtId: true,
      status: true,
      endAt: true,
      review: { select: { id: true } },
    },
  })
  // Đơn của người khác coi như không tồn tại.
  if (!booking || booking.userId !== input.userId) return notFound

  const eligibility = reviewEligibility(
    { status: booking.status, endAt: booking.endAt, hasReview: booking.review !== null },
    now
  )
  if (!eligibility.ok) return eligibility

  try {
    const review = await db.review.create({
      data: {
        bookingId: booking.id,
        userId: input.userId,
        courtId: booking.courtId,
        rating: input.rating,
        comment: input.comment,
      },
    })
    await writeAuditLog({
      actorId: input.userId,
      action: "review.create",
      entityType: "review",
      entityId: review.id,
      after: { bookingId: booking.id, rating: input.rating },
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, code: "already_reviewed", message: "Đơn này đã được đánh giá." }
    }
    throw error
  }
  return { ok: true, courtId: booking.courtId }
}
