// Báo giá phía server: lấy sân, quy tắc giá và ngày lễ từ database rồi gọi bộ tính giá thuần.
// Dùng khi hiển thị giá lúc chọn giờ (bước 7) và khi tạo đơn (bước 8). Không cache: giá trên
// đơn phải tính từ dữ liệu mới nhất.
import "server-only"

import { db } from "@/lib/db"
import { type PriceQuote, PricingError, quotePrice } from "@/lib/pricing"
import type { SportCode } from "@/lib/sports"
import { toVnDateKey } from "@/lib/time"

export type PriceQuoteResult =
  | { ok: true; quote: PriceQuote; court: { id: string; name: string; sport: SportCode } }
  | { ok: false; code: "court_not_found" | "invalid_range" | "missing_rule"; message: string }

/** "YYYY-MM-DD" -> giá trị cột DATE trong Postgres (Prisma đọc/ghi DATE ở 00:00 UTC). */
function dateColumnValue(dateKey: string): Date {
  return new Date(`${dateKey}T00:00:00.000Z`)
}

export async function getPriceQuote(input: {
  courtId: string
  startAt: Date
  endAt: Date
}): Promise<PriceQuoteResult> {
  const court = await db.court.findUnique({
    where: { id: input.courtId },
    select: { id: true, name: true, sport: true, isActive: true },
  })
  if (!court || !court.isActive) {
    return { ok: false, code: "court_not_found", message: "Sân không tồn tại hoặc đang tạm ngừng." }
  }
  if (Number.isNaN(input.startAt.getTime())) {
    return { ok: false, code: "invalid_range", message: "Thời gian không hợp lệ." }
  }

  const dateKey = toVnDateKey(input.startAt)
  const [rules, holiday] = await Promise.all([
    db.priceRule.findMany({
      where: { sport: court.sport, OR: [{ courtId: null }, { courtId: court.id }] },
    }),
    db.holiday.findUnique({ where: { date: dateColumnValue(dateKey) }, select: { id: true } }),
  ])

  try {
    const quote = quotePrice({
      court,
      startAt: input.startAt,
      endAt: input.endAt,
      rules,
      holidayDateKeys: holiday ? [dateKey] : [],
    })
    return { ok: true, quote, court: { id: court.id, name: court.name, sport: court.sport } }
  } catch (error) {
    if (error instanceof PricingError) {
      if (error.code === "missing_rule") {
        // Lỗi cấu hình của admin: ghi log để sửa bảng giá, khách chỉ thấy câu chung.
        console.error("[pricing]", error.message)
        return {
          ok: false,
          code: "missing_rule",
          message: "Khung giờ này chưa có giá. Vui lòng chọn giờ khác hoặc liên hệ sân.",
        }
      }
      return { ok: false, code: error.code, message: error.message }
    }
    throw error
  }
}
