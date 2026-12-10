import { z } from "zod"

export const REVIEW_COMMENT_MAX = 1000

export const reviewSchema = z.object({
  bookingCode: z.string().trim().min(1, { error: "Thiếu mã đơn" }),
  rating: z.coerce
    .number({ error: "Vui lòng chọn số sao" })
    .int({ error: "Vui lòng chọn số sao" })
    .min(1, { error: "Vui lòng chọn từ 1 đến 5 sao" })
    .max(5, { error: "Vui lòng chọn từ 1 đến 5 sao" }),
  comment: z
    .string()
    .trim()
    .max(REVIEW_COMMENT_MAX, { error: `Bình luận tối đa ${REVIEW_COMMENT_MAX} ký tự` })
    .default(""),
})

export type ReviewInput = z.input<typeof reviewSchema>
