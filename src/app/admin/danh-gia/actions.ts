"use server"

import { updateTag } from "next/cache"
import { z } from "zod"

import type { ActionResult } from "@/lib/action-result"
import { setReviewHidden } from "@/lib/admin-reviews"
import { NOT_ADMIN } from "@/lib/admin-shared"
import { COURTS_TAG, courtReviewsTag } from "@/lib/courts"
import { requireAdminAction } from "@/lib/session"

export async function setReviewHiddenAction(id: unknown, isHidden: unknown): Promise<ActionResult> {
  const admin = await requireAdminAction()
  if (!admin) return NOT_ADMIN
  if (!z.uuid().safeParse(id).success || typeof isHidden !== "boolean") {
    return { ok: false, message: "Dữ liệu không hợp lệ." }
  }
  const result = await setReviewHidden(id as string, isHidden, admin.id)
  if (!result.ok) return { ok: false, message: result.message }
  // Điểm trung bình (danh sách sân) và danh sách đánh giá (trang sân) đều đổi.
  updateTag(courtReviewsTag(result.courtId))
  updateTag(COURTS_TAG)
  return { ok: true, message: isHidden ? "Đã ẩn đánh giá." : "Đánh giá đã hiện lại." }
}
