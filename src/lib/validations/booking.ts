import { z } from "zod"

import { parseTimeParam } from "@/lib/booking-search-params"
import { isValidDateKey } from "@/lib/time"

const timeField = z.string().transform((value, ctx) => {
  const minute = parseTimeParam(value)
  if (minute === null) {
    ctx.addIssue({ code: "custom", message: "Giờ không hợp lệ" })
    return z.NEVER
  }
  return minute
})

/** Dữ liệu form xác nhận đặt sân. Không có giá: giá luôn tính lại ở server. */
export const createBookingSchema = z
  .object({
    courtId: z.uuid({ error: "Sân không hợp lệ" }),
    date: z.string().refine(isValidDateKey, { error: "Ngày không hợp lệ" }),
    start: timeField,
    end: timeField,
    agree: z.literal(true, { error: "Vui lòng đồng ý với chính sách đặt sân và hủy sân" }),
  })
  .refine((v) => v.end > v.start, { error: "Giờ kết thúc phải sau giờ bắt đầu", path: ["end"] })

export type CreateBookingInput = z.input<typeof createBookingSchema>
