// Quy tắc đánh giá (docs/SPEC.md mục 3.5). Hàm thuần, dùng cả ở giao diện và server.
import type { BookingStatus } from "@/generated/prisma/enums"

export type ReviewEligibility =
  | { ok: true }
  | { ok: false; code: "not_confirmed" | "not_finished" | "already_reviewed"; message: string }

/** Chỉ đơn CONFIRMED đã kết thúc và chưa có đánh giá mới được đánh giá. */
export function reviewEligibility(
  booking: { status: BookingStatus; endAt: Date; hasReview: boolean },
  now: Date
): ReviewEligibility {
  if (booking.hasReview) {
    return { ok: false, code: "already_reviewed", message: "Đơn này đã được đánh giá." }
  }
  if (booking.status !== "CONFIRMED") {
    return {
      ok: false,
      code: "not_confirmed",
      message: "Chỉ đánh giá được đơn đã thanh toán và đã chơi.",
    }
  }
  if (booking.endAt.getTime() > now.getTime()) {
    return { ok: false, code: "not_finished", message: "Bạn đánh giá được sau khi chơi xong." }
  }
  return { ok: true }
}

export const RATING_LABELS: Record<number, string> = {
  1: "Rất tệ",
  2: "Chưa tốt",
  3: "Bình thường",
  4: "Tốt",
  5: "Tuyệt vời",
}

/** Số đánh giá theo từng mức sao 5→1, kèm phần trăm (làm tròn) để vẽ thanh phân bố. */
export function ratingDistribution(counts: Partial<Record<number, number>>) {
  const total = [1, 2, 3, 4, 5].reduce((sum, star) => sum + (counts[star] ?? 0), 0)
  return [5, 4, 3, 2, 1].map((star) => {
    const count = counts[star] ?? 0
    return { star, count, percent: total === 0 ? 0 : Math.round((count / total) * 100) }
  })
}
