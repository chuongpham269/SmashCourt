import "server-only"

import type { AuthTokenType } from "@/generated/prisma/client"
import { db } from "@/lib/db"
import {
  RESET_PASSWORD_TTL_MINUTES,
  VERIFY_EMAIL_TTL_MINUTES,
  evaluateToken,
  generateRawToken,
  hashToken,
  type TokenState,
} from "@/lib/auth-token-utils"

const TTL_MINUTES: Record<AuthTokenType, number> = {
  VERIFY_EMAIL: VERIFY_EMAIL_TTL_MINUTES,
  RESET_PASSWORD: RESET_PASSWORD_TTL_MINUTES,
}

/**
 * Tạo token mới và trả về token gốc (chỉ dùng để gửi mail, không lưu).
 * Các token cùng loại chưa dùng của người này bị vô hiệu, nên chỉ link mới nhất có tác dụng.
 */
export async function createAuthToken(userId: string, type: AuthTokenType): Promise<string> {
  const rawToken = generateRawToken()
  const now = new Date()
  await db.$transaction([
    db.authToken.updateMany({
      where: { userId, type, usedAt: null },
      data: { usedAt: now },
    }),
    db.authToken.create({
      data: {
        userId,
        type,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(now.getTime() + TTL_MINUTES[type] * 60_000),
      },
    }),
  ])
  return rawToken
}

/** Lần gửi gần nhất (để giới hạn tần suất gửi lại). */
export async function lastTokenSentAt(userId: string, type: AuthTokenType): Promise<Date | null> {
  const last = await db.authToken.findFirst({
    where: { userId, type },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  })
  return last?.createdAt ?? null
}

export type ConsumeResult =
  | { ok: true; userId: string }
  | { ok: false; reason: Exclude<TokenState, "valid">; userId?: string }

/**
 * Dùng token: kiểm tra rồi đánh dấu đã dùng. Phép cập nhật có điều kiện "used_at IS NULL"
 * nên hai request cùng lúc chỉ một cái thành công.
 */
export async function consumeAuthToken(
  rawToken: string,
  type: AuthTokenType
): Promise<ConsumeResult> {
  const record = await db.authToken.findUnique({ where: { tokenHash: hashToken(rawToken) } })
  const state = evaluateToken(record, type)
  if (!record || state !== "valid") {
    return { ok: false, reason: state === "valid" ? "not_found" : state, userId: record?.userId }
  }

  const { count } = await db.authToken.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: new Date() },
  })
  if (count === 0) return { ok: false, reason: "used", userId: record.userId }
  return { ok: true, userId: record.userId }
}

/** Kiểm tra token còn dùng được không mà KHÔNG đánh dấu đã dùng (để hiển thị form đặt lại mật khẩu). */
export async function peekAuthToken(rawToken: string, type: AuthTokenType): Promise<TokenState> {
  const record = await db.authToken.findUnique({ where: { tokenHash: hashToken(rawToken) } })
  return evaluateToken(record, type)
}
