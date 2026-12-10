"use server"

import { updateTag } from "next/cache"
import { z } from "zod"

import { type ActionResult, invalidInput } from "@/lib/action-result"
import { createHoliday, deleteHoliday, updateHoliday } from "@/lib/admin-holidays"
import { NOT_ADMIN } from "@/lib/admin-shared"
import { COURTS_TAG } from "@/lib/courts"
import { requireAdminAction } from "@/lib/session"
import { holidaySchema } from "@/lib/validations/admin"

export async function saveHolidayAction(id: string | null, input: unknown): Promise<ActionResult> {
  const admin = await requireAdminAction()
  if (!admin) return NOT_ADMIN
  if (id !== null && !z.uuid().safeParse(id).success) {
    return { ok: false, message: "Ngày lễ không hợp lệ." }
  }
  const parsed = holidaySchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)
  const result = id
    ? await updateHoliday(id, parsed.data, admin.id)
    : await createHoliday(parsed.data, admin.id)
  if (!result.ok) {
    return {
      ok: false,
      message: result.message,
      fieldErrors: result.field ? { [result.field]: result.message } : undefined,
    }
  }
  updateTag(COURTS_TAG)
  return { ok: true, message: id ? "Đã lưu ngày lễ." : "Đã thêm ngày lễ." }
}

export async function deleteHolidayAction(id: unknown): Promise<ActionResult> {
  const admin = await requireAdminAction()
  if (!admin) return NOT_ADMIN
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Ngày lễ không hợp lệ." }
  const result = await deleteHoliday(id as string, admin.id)
  if (!result.ok) return { ok: false, message: result.message }
  updateTag(COURTS_TAG)
  return { ok: true, message: "Đã xóa ngày lễ." }
}
