// Schema zod dùng chung cho form (trình duyệt) và server action (server).
// Server luôn kiểm tra lại, không tin dữ liệu từ trình duyệt.
import { z } from "zod"

export const PASSWORD_MIN_LENGTH = 8

/** Số di động Việt Nam: 0 hoặc +84, theo sau là đầu số 3/5/7/8/9 và 8 chữ số. */
export const VN_PHONE_REGEX = /^(0|\+84)(3|5|7|8|9)\d{8}$/

export const emailSchema = z
  .string({ error: "Vui lòng nhập email" })
  .trim()
  .min(1, { error: "Vui lòng nhập email" })
  .max(254, { error: "Email quá dài" })
  .pipe(z.email({ error: "Email không hợp lệ" }))
  .transform((value) => value.toLowerCase())

export const passwordSchema = z
  .string({ error: "Vui lòng nhập mật khẩu" })
  .min(PASSWORD_MIN_LENGTH, { error: `Mật khẩu cần ít nhất ${PASSWORD_MIN_LENGTH} ký tự` })
  .max(72, { error: "Mật khẩu tối đa 72 ký tự" }) // bcrypt chỉ dùng 72 byte đầu
  .regex(/[A-Za-z]/, { error: "Mật khẩu cần có ít nhất một chữ cái" })
  .regex(/\d/, { error: "Mật khẩu cần có ít nhất một chữ số" })

export const nameSchema = z
  .string({ error: "Vui lòng nhập họ tên" })
  .trim()
  .min(2, { error: "Họ tên cần ít nhất 2 ký tự" })
  .max(80, { error: "Họ tên tối đa 80 ký tự" })

/** Số điện thoại không bắt buộc: chuỗi rỗng được chuyển thành undefined. */
export const optionalPhoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s.-]/g, ""))
  .refine((value) => value === "" || VN_PHONE_REGEX.test(value), {
    error: "Số điện thoại không hợp lệ (ví dụ 0901234567)",
  })
  .transform((value) => (value === "" ? undefined : value))
  .optional()

export const registerSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    phone: optionalPhoneSchema,
    password: passwordSchema,
    confirmPassword: z.string({ error: "Vui lòng nhập lại mật khẩu" }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: "Mật khẩu nhập lại không khớp",
    path: ["confirmPassword"],
  })

export const loginSchema = z.object({
  email: emailSchema,
  // Khi đăng nhập không áp quy tắc độ mạnh, chỉ cần có nhập.
  password: z
    .string({ error: "Vui lòng nhập mật khẩu" })
    .min(1, { error: "Vui lòng nhập mật khẩu" }),
})

export const forgotPasswordSchema = z.object({
  email: emailSchema,
})

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1),
    password: passwordSchema,
    confirmPassword: z.string({ error: "Vui lòng nhập lại mật khẩu" }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: "Mật khẩu nhập lại không khớp",
    path: ["confirmPassword"],
  })

export const profileSchema = z.object({
  name: nameSchema,
  phone: optionalPhoneSchema,
})

export type RegisterInput = z.input<typeof registerSchema>
export type LoginInput = z.input<typeof loginSchema>
export type ForgotPasswordInput = z.input<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.input<typeof resetPasswordSchema>
export type ProfileInput = z.input<typeof profileSchema>

/**
 * Chỉ cho phép chuyển hướng tới đường dẫn nội bộ ("/dat-san"), chặn link sang trang khác
 * ("https://evil.com", "//evil.com") để tránh lỗ hổng open redirect.
 */
export function safeCallbackUrl(value: unknown, fallback = "/"): string {
  if (typeof value !== "string") return fallback
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback
  return value
}
