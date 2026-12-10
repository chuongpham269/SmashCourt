// Phần thuần (không đụng database) của token xác nhận email / đặt lại mật khẩu, để unit test được.
import { createHash, randomBytes } from "node:crypto"

export const VERIFY_EMAIL_TTL_MINUTES = 24 * 60
export const RESET_PASSWORD_TTL_MINUTES = 60
/** Khoảng cách tối thiểu giữa hai lần gửi mail cho cùng một người. */
export const RESEND_COOLDOWN_SECONDS = 60

/** Token gốc gửi qua email: 32 byte ngẫu nhiên, mã hóa base64url (an toàn khi đặt trong URL). */
export function generateRawToken(): string {
  return randomBytes(32).toString("base64url")
}

/** Database chỉ lưu bản băm SHA-256; lộ database cũng không dùng được token. */
export function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex")
}

export type TokenRecord = {
  type: string
  expiresAt: Date
  usedAt: Date | null
}

export type TokenState = "valid" | "not_found" | "wrong_type" | "used" | "expired"

/** Đánh giá trạng thái token. Thứ tự: không tồn tại -> sai loại -> đã dùng -> hết hạn -> hợp lệ. */
export function evaluateToken(
  record: TokenRecord | null,
  expectedType: string,
  now: Date = new Date()
): TokenState {
  if (!record) return "not_found"
  if (record.type !== expectedType) return "wrong_type"
  if (record.usedAt) return "used"
  if (record.expiresAt.getTime() <= now.getTime()) return "expired"
  return "valid"
}

/** Số giây còn phải chờ trước khi được gửi lại mail; 0 nghĩa là gửi được ngay. */
export function resendWaitSeconds(lastSentAt: Date | null, now: Date = new Date()): number {
  if (!lastSentAt) return 0
  const elapsed = Math.floor((now.getTime() - lastSentAt.getTime()) / 1000)
  return Math.max(0, RESEND_COOLDOWN_SECONDS - elapsed)
}
