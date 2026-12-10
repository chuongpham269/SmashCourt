"use server"

import { updateTag } from "next/cache"
import { z } from "zod"

import { type ActionResult, invalidInput } from "@/lib/action-result"
import { createPriceRule, deletePriceRule, updatePriceRule } from "@/lib/admin-prices"
import { NOT_ADMIN } from "@/lib/admin-shared"
import { COURTS_TAG } from "@/lib/courts"
import { requireAdminAction } from "@/lib/session"
import { priceRuleSchema } from "@/lib/validations/admin"

export async function savePriceRuleAction(
  id: string | null,
  input: unknown
): Promise<ActionResult> {
  const admin = await requireAdminAction()
  if (!admin) return NOT_ADMIN
  if (id !== null && !z.uuid().safeParse(id).success) {
    return { ok: false, message: "Khung giá không hợp lệ." }
  }
  const parsed = priceRuleSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)

  const result = id
    ? await updatePriceRule(id, parsed.data, admin.id)
    : await createPriceRule(parsed.data, admin.id)
  if (!result.ok) return { ok: false, message: result.message }
  // Bảng giá hiện ở trang sân (được cache).
  updateTag(COURTS_TAG)
  return { ok: true, message: id ? "Đã lưu khung giá." : "Đã thêm khung giá." }
}

export async function deletePriceRuleAction(id: unknown): Promise<ActionResult> {
  const admin = await requireAdminAction()
  if (!admin) return NOT_ADMIN
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Khung giá không hợp lệ." }
  const result = await deletePriceRule(id as string, admin.id)
  if (!result.ok) return { ok: false, message: result.message }
  updateTag(COURTS_TAG)
  return { ok: true, message: "Đã xóa khung giá." }
}
