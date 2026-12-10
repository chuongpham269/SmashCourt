import "server-only"

import { CredentialsSignin } from "next-auth"

import { db } from "@/lib/db"
import { verifyPassword } from "@/lib/password"
import { loginSchema } from "@/lib/validations/auth"

/** Email chưa xác nhận: tách riêng mã lỗi để form hiện nút "Gửi lại mail xác nhận". */
export class EmailNotVerifiedError extends CredentialsSignin {
  code = "email_not_verified"
}

export type AuthorizedUser = {
  id: string
  name: string
  email: string
  role: "CUSTOMER" | "ADMIN"
}

/**
 * Kiểm tra email + mật khẩu. Trả về null nếu sai (không nói rõ sai email hay sai mật khẩu);
 * ném EmailNotVerifiedError nếu đúng nhưng email chưa xác nhận.
 */
export async function authorizeCredentials(credentials: unknown): Promise<AuthorizedUser | null> {
  const parsed = loginSchema.safeParse(credentials)
  if (!parsed.success) return null

  const user = await db.user.findUnique({ where: { email: parsed.data.email } })
  const passwordOk = await verifyPassword(parsed.data.password, user?.passwordHash)
  if (!user || !passwordOk) return null
  if (!user.emailVerified) throw new EmailNotVerifiedError()

  return { id: user.id, name: user.name, email: user.email, role: user.role }
}
