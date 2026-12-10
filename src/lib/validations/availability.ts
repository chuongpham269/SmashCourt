import { z } from "zod"

import { isBookableDate } from "@/lib/availability"
import { sportBySlug, type SportInfo } from "@/lib/sports"
import { isValidDateKey } from "@/lib/time"

/** Tham số của GET /api/availability: ?sport=cau-long&date=2027-01-04 */
export function availabilityQuerySchema(now: Date) {
  return z.object({
    sport: z.string({ error: "Thiếu môn (sport)" }).transform((slug, ctx): SportInfo => {
      const sport = sportBySlug(slug)
      if (!sport) {
        ctx.addIssue({ code: "custom", message: "Môn không hợp lệ (cau-long, tennis, pickleball)" })
        return z.NEVER
      }
      return sport
    }),
    date: z
      .string({ error: "Thiếu ngày (date)" })
      .refine(isValidDateKey, { error: "Ngày phải có dạng YYYY-MM-DD", abort: true })
      .refine((d) => isBookableDate(d, now), {
        error: "Chỉ xem được lịch từ hôm nay đến 7 ngày tới",
      }),
  })
}
