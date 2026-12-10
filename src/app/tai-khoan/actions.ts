"use server"

import { type ActionResult, invalidInput } from "@/lib/action-result"
import { writeAuditLog } from "@/lib/audit"
import { db } from "@/lib/db"
import { getCurrentUser } from "@/lib/session"
import { profileSchema } from "@/lib/validations/auth"

export async function updateProfileAction(input: unknown): Promise<ActionResult> {
  // Server action là endpoint công khai: luôn tự kiểm tra đăng nhập, không tin giao diện.
  const user = await getCurrentUser()
  if (!user) return { ok: false, message: "Phiên đăng nhập đã hết, vui lòng đăng nhập lại." }

  const parsed = profileSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)
  const after = { name: parsed.data.name, phone: parsed.data.phone ?? null }

  await db.user.update({ where: { id: user.id }, data: after })
  await writeAuditLog({
    actorId: user.id,
    action: "user.update_profile",
    entityType: "user",
    entityId: user.id,
    before: { name: user.name, phone: user.phone },
    after,
  })
  return { ok: true, message: "Đã lưu thông tin." }
}
