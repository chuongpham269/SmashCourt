import "server-only"

import { writeAuditLog } from "@/lib/audit"
import { consumeAuthToken } from "@/lib/auth-tokens"
import { db } from "@/lib/db"

export type VerifyEmailState = "verified" | "already_verified" | "expired" | "invalid"

/** Dùng ở trang /xac-nhan-email. Chạy lại nhiều lần vẫn an toàn (ví dụ trình quét link của hộp thư mở trước). */
export async function verifyEmailToken(rawToken: string): Promise<VerifyEmailState> {
  const result = await consumeAuthToken(rawToken, "VERIFY_EMAIL")

  if (!result.ok) {
    if (result.userId) {
      const user = await db.user.findUnique({ where: { id: result.userId } })
      if (user?.emailVerified) return "already_verified"
    }
    return result.reason === "expired" ? "expired" : "invalid"
  }

  const user = await db.user.findUnique({ where: { id: result.userId } })
  if (!user) return "invalid"
  if (user.emailVerified) return "already_verified"

  await db.user.update({ where: { id: user.id }, data: { emailVerified: new Date() } })
  await writeAuditLog({
    actorId: user.id,
    action: "user.verify_email",
    entityType: "user",
    entityId: user.id,
  })
  return "verified"
}
