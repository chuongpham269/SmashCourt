// Tiện ích dùng chung cho server action của admin.
import type { ActionResult } from "@/lib/action-result"

export const NOT_ADMIN: ActionResult<never> = {
  ok: false,
  code: "forbidden",
  message: "Bạn không có quyền thực hiện thao tác này.",
}

/** Giá trị cột DATE (holidays.date) cho một ngày "YYYY-MM-DD". */
export function dateColumnValue(dateKey: string): Date {
  return new Date(`${dateKey}T00:00:00.000Z`)
}

/** Ngày "YYYY-MM-DD" từ giá trị cột DATE. */
export function dateKeyOfColumn(value: Date): string {
  return value.toISOString().slice(0, 10)
}
