// @vitest-environment node
//
// Test tích hợp luồng xác thực trên database thật: token xác nhận email, đặt lại mật khẩu, đăng nhập.
// Tạo user tạm với email ngẫu nhiên và xóa sạch sau khi chạy. Tự bỏ qua khi chưa có DATABASE_URL.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

const hasDb = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDb)("luồng xác thực (cần DATABASE_URL)", async () => {
  const { db } = await import("@/lib/db")
  const { createAuthToken, consumeAuthToken, peekAuthToken, lastTokenSentAt } =
    await import("@/lib/auth-tokens")
  const { verifyEmailToken } = await import("@/lib/verify-email")
  const { authorizeCredentials, EmailNotVerifiedError } = await import("@/lib/authorize")
  const { hashPassword } = await import("@/lib/password")
  const { hashToken } = await import("@/lib/auth-token-utils")

  const email = `auth-test-${randomUUID()}@example.com`
  const password = "matkhau123"
  let userId: string

  beforeAll(async () => {
    const user = await db.user.create({
      data: { name: "Người Test", email, passwordHash: await hashPassword(password) },
    })
    userId = user.id
  })

  afterAll(async () => {
    if (userId) {
      await db.auditLog.deleteMany({ where: { entityId: userId } })
      await db.user.delete({ where: { id: userId } }) // auth_tokens xóa theo (cascade)
    }
  })

  it("chưa xác nhận email thì không đăng nhập được", async () => {
    await expect(authorizeCredentials({ email, password })).rejects.toBeInstanceOf(
      EmailNotVerifiedError
    )
  })

  it("chỉ lưu bản băm của token, không lưu token gốc", async () => {
    const raw = await createAuthToken(userId, "VERIFY_EMAIL")
    const stored = await db.authToken.findMany({ where: { userId } })
    expect(stored.some((t) => t.tokenHash === hashToken(raw))).toBe(true)
    expect(stored.some((t) => t.tokenHash === raw)).toBe(false)
    expect(await lastTokenSentAt(userId, "VERIFY_EMAIL")).toBeInstanceOf(Date)
  })

  it("tạo link mới thì link cũ hết tác dụng", async () => {
    const oldToken = await createAuthToken(userId, "VERIFY_EMAIL")
    const newToken = await createAuthToken(userId, "VERIFY_EMAIL")
    expect(await peekAuthToken(oldToken, "VERIFY_EMAIL")).toBe("used")
    expect(await peekAuthToken(newToken, "VERIFY_EMAIL")).toBe("valid")
  })

  it("xác nhận email: lần đầu thành công, mở lại link vẫn báo đã xác nhận", async () => {
    const token = await createAuthToken(userId, "VERIFY_EMAIL")
    expect(await verifyEmailToken(token)).toBe("verified")
    expect(await verifyEmailToken(token)).toBe("already_verified")
    expect(await verifyEmailToken("token-bia")).toBe("invalid")

    const user = await db.user.findUniqueOrThrow({ where: { id: userId } })
    expect(user.emailVerified).toBeInstanceOf(Date)
  })

  it("đã xác nhận thì đăng nhập được", async () => {
    await expect(authorizeCredentials({ email, password })).resolves.toMatchObject({
      id: userId,
      email,
      role: "CUSTOMER",
    })
  })

  it("token xác nhận email không dùng để đặt lại mật khẩu được", async () => {
    const token = await createAuthToken(userId, "VERIFY_EMAIL")
    expect(await consumeAuthToken(token, "RESET_PASSWORD")).toMatchObject({
      ok: false,
      reason: "wrong_type",
    })
  })

  it("token đặt lại mật khẩu chỉ dùng được một lần, kể cả khi bấm hai lần cùng lúc", async () => {
    const token = await createAuthToken(userId, "RESET_PASSWORD")
    expect(await peekAuthToken(token, "RESET_PASSWORD")).toBe("valid") // xem không làm mất token
    const results = await Promise.all([
      consumeAuthToken(token, "RESET_PASSWORD"),
      consumeAuthToken(token, "RESET_PASSWORD"),
    ])
    expect(results.filter((r) => r.ok)).toHaveLength(1)
    expect(results.find((r) => !r.ok)).toMatchObject({ reason: "used" })
  })

  it("token hết hạn bị từ chối", async () => {
    const token = await createAuthToken(userId, "RESET_PASSWORD")
    await db.authToken.update({
      where: { tokenHash: hashToken(token) },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })
    expect(await consumeAuthToken(token, "RESET_PASSWORD")).toMatchObject({
      ok: false,
      reason: "expired",
    })
  })
})
