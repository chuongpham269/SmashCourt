// Kiểm tra dữ liệu các form quản trị (bước 14). Dùng chung cho form (client) và server action.
import { z } from "zod"

import { CLOSE_MINUTE, OPEN_MINUTE, SLOT_MINUTES } from "@/lib/booking-rules"
import { isValidDateKey } from "@/lib/time"

const SPORT_CODES = ["BADMINTON", "TENNIS", "PICKLEBALL"] as const
const DAY_TYPES = ["WEEKDAY", "WEEKEND", "HOLIDAY"] as const

/** "HH:MM" trong giờ mở cửa, bước 30 phút -> phút trong ngày. */
export const openingTimeSchema = z.string().transform((value, ctx) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim())
  const minute = match ? Number(match[1]) * 60 + Number(match[2]) : NaN
  if (
    !Number.isInteger(minute) ||
    minute < OPEN_MINUTE ||
    minute > CLOSE_MINUTE ||
    minute % SLOT_MINUTES !== 0
  ) {
    ctx.addIssue({ code: "custom", message: "Chọn giờ từ 07:00 đến 22:00, bước 30 phút" })
    return z.NEVER
  }
  return minute
})

const dateKeySchema = z.string().trim().refine(isValidDateKey, { error: "Ngày không hợp lệ" })

const optionalUuid = z
  .union([z.uuid(), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v ? v : null))

// ---- Sân ----

export const courtSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Vui lòng nhập tên sân" })
    .max(60, { error: "Tên sân tối đa 60 ký tự" }),
  sport: z.enum(SPORT_CODES, { error: "Vui lòng chọn môn" }),
  surface: z
    .string()
    .trim()
    .min(1, { error: "Vui lòng nhập loại mặt sân" })
    .max(60, { error: "Tối đa 60 ký tự" }),
  indoor: z.boolean(),
  description: z.string().trim().max(2000, { error: "Mô tả tối đa 2000 ký tự" }).default(""),
  /** Mỗi dòng một tiện ích; bỏ dòng trống và dòng trùng. */
  amenities: z
    .string()
    .default("")
    .transform((text) => [
      ...new Set(
        text
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
      ),
    ])
    .pipe(
      z
        .array(z.string().max(60, { error: "Mỗi tiện ích tối đa 60 ký tự" }))
        .max(20, { error: "Tối đa 20 tiện ích" })
    ),
  sortOrder: z.coerce
    .number({ error: "Thứ tự phải là số" })
    .int({ error: "Thứ tự phải là số nguyên" })
    .min(0, { error: "Thứ tự từ 0 đến 999" })
    .max(999, { error: "Thứ tự từ 0 đến 999" }),
  isActive: z.boolean(),
})
export type CourtFormInput = z.input<typeof courtSchema>
export type CourtData = z.output<typeof courtSchema>

// ---- Bảng giá ----

export const priceRuleSchema = z
  .object({
    sport: z.enum(SPORT_CODES, { error: "Vui lòng chọn môn" }),
    courtId: optionalUuid,
    dayType: z.enum(DAY_TYPES, { error: "Vui lòng chọn loại ngày" }),
    start: openingTimeSchema,
    end: openingTimeSchema,
    pricePerHour: z.coerce
      .number({ error: "Giá phải là số" })
      .int({ error: "Giá phải là số nguyên" })
      .min(1000, { error: "Giá tối thiểu 1.000 ₫" })
      .max(10_000_000, { error: "Giá tối đa 10.000.000 ₫" })
      .refine((v) => v % 1000 === 0, { error: "Giá phải chia hết cho 1.000 ₫" }),
  })
  .refine((v) => v.start < v.end, { error: "Giờ kết thúc phải sau giờ bắt đầu", path: ["end"] })
export type PriceRuleFormInput = z.input<typeof priceRuleSchema>

// ---- Ngày lễ ----

export const holidaySchema = z.object({
  date: dateKeySchema,
  name: z
    .string()
    .trim()
    .min(1, { error: "Vui lòng nhập tên ngày lễ" })
    .max(80, { error: "Tối đa 80 ký tự" }),
})
export type HolidayFormInput = z.input<typeof holidaySchema>

// ---- Khóa sân ----

export const courtBlockSchema = z
  .object({
    courtIds: z.array(z.uuid()).min(1, { error: "Chọn ít nhất một sân" }).max(50),
    startDate: dateKeySchema,
    startTime: openingTimeSchema,
    endDate: dateKeySchema,
    endTime: openingTimeSchema,
    reason: z.string().trim().max(200, { error: "Lý do tối đa 200 ký tự" }).default(""),
    /** Admin đã xem danh sách đơn bị trùng và vẫn muốn khóa. */
    confirmConflicts: z.boolean().default(false),
  })
  .refine(
    (v) =>
      `${v.endDate} ${String(v.endTime).padStart(4, "0")}` >
      `${v.startDate} ${String(v.startTime).padStart(4, "0")}`,
    {
      error: "Thời điểm kết thúc phải sau thời điểm bắt đầu",
      path: ["endTime"],
    }
  )
export type CourtBlockFormInput = z.input<typeof courtBlockSchema>
