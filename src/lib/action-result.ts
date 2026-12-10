import type { z } from "zod"

/** Kết quả chuẩn của server action, để form hiển thị thông báo và lỗi từng ô. */
export type ActionResult<TData = undefined> =
  | { ok: true; message?: string; data?: TData }
  | {
      ok: false
      message?: string
      /** Mã lỗi để giao diện xử lý riêng, ví dụ "email_not_verified". */
      code?: string
      fieldErrors?: Record<string, string>
    }

/** Lấy lỗi đầu tiên của mỗi ô từ kết quả zod. */
export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form"
    if (!(key in result)) result[key] = issue.message
  }
  return result
}

export function invalidInput(error: z.ZodError): ActionResult<never> {
  return {
    ok: false,
    message: "Vui lòng kiểm tra lại thông tin.",
    fieldErrors: zodFieldErrors(error),
  }
}
