"use server"

import { z } from "zod"

import { type ActionResult, invalidInput } from "@/lib/action-result"
import { type BlockConflict, createCourtBlocks, deleteCourtBlock } from "@/lib/admin-blocks"
import { NOT_ADMIN } from "@/lib/admin-shared"
import { requireAdminAction } from "@/lib/session"
import { vnDateTime } from "@/lib/time"
import { courtBlockSchema } from "@/lib/validations/admin"

export type ConflictView = {
  code: string
  courtName: string
  startAt: string
  endAt: string
  status: "CONFIRMED" | "PENDING_PAYMENT"
  customerName: string
  customerPhone: string | null
}

const toView = (c: BlockConflict): ConflictView => ({
  code: c.code,
  courtName: c.courtName,
  startAt: c.startAt.toISOString(),
  endAt: c.endAt.toISOString(),
  status: c.status,
  customerName: c.customerName,
  customerPhone: c.customerPhone,
})

/** Như ActionResult, thêm danh sách đơn trùng khi code = "conflicts". */
export type CreateBlockResult = ActionResult & { conflicts?: ConflictView[] }

export async function createCourtBlockAction(input: unknown): Promise<CreateBlockResult> {
  const admin = await requireAdminAction()
  if (!admin) return NOT_ADMIN
  const parsed = courtBlockSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)
  const d = parsed.data
  const result = await createCourtBlocks(
    {
      courtIds: d.courtIds,
      startAt: vnDateTime(d.startDate, d.startTime),
      endAt: vnDateTime(d.endDate, d.endTime),
      reason: d.reason,
      confirmConflicts: d.confirmConflicts,
    },
    admin.id
  )
  if (!result.ok) {
    if (result.code === "conflicts") {
      return {
        ok: false,
        code: "conflicts",
        message: `Khoảng khóa trùng ${result.conflicts.length} đơn còn hiệu lực.`,
        conflicts: result.conflicts.map(toView),
      }
    }
    return { ok: false, message: result.message }
  }
  // Lịch trống của khách cập nhật qua Realtime (trigger trên court_blocks) và lần tải sau.
  const extra =
    result.conflicts.length > 0
      ? ` ${result.conflicts.length} đơn bị trùng vẫn giữ nguyên, hãy liên hệ khách.`
      : ""
  return { ok: true, message: `Đã khóa ${result.count} sân.${extra}` }
}

export async function deleteCourtBlockAction(id: unknown): Promise<ActionResult> {
  const admin = await requireAdminAction()
  if (!admin) return NOT_ADMIN
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Lịch khóa không hợp lệ." }
  const result = await deleteCourtBlock(id as string, admin.id)
  if (!result.ok) return { ok: false, message: result.message }
  return { ok: true, message: "Đã gỡ khóa sân." }
}
