// @vitest-environment node
import { describe, expect, it } from "vitest"

import { evaluateToken, generateRawToken, hashToken, resendWaitSeconds } from "./auth-token-utils"

const now = new Date("2027-01-04T10:00:00Z")
const later = new Date("2027-01-04T11:00:00Z")

describe("generateRawToken / hashToken", () => {
  it("token đủ dài, an toàn khi đặt trong URL, không trùng", () => {
    const tokens = new Set(Array.from({ length: 100 }, generateRawToken))
    expect(tokens.size).toBe(100)
    for (const t of tokens) expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/)
  })

  it("băm cố định và không để lộ token gốc", () => {
    const token = generateRawToken()
    expect(hashToken(token)).toBe(hashToken(token))
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/)
    expect(hashToken(token)).not.toContain(token)
  })
})

describe("evaluateToken", () => {
  const valid = { type: "VERIFY_EMAIL", expiresAt: later, usedAt: null }

  it("hợp lệ", () => {
    expect(evaluateToken(valid, "VERIFY_EMAIL", now)).toBe("valid")
  })

  it("không tồn tại", () => {
    expect(evaluateToken(null, "VERIFY_EMAIL", now)).toBe("not_found")
  })

  it("sai loại (token xác nhận email không dùng để đặt lại mật khẩu được)", () => {
    expect(evaluateToken(valid, "RESET_PASSWORD", now)).toBe("wrong_type")
  })

  it("đã dùng", () => {
    expect(evaluateToken({ ...valid, usedAt: now }, "VERIFY_EMAIL", now)).toBe("used")
  })

  it("hết hạn, kể cả đúng thời điểm hết hạn", () => {
    expect(evaluateToken({ ...valid, expiresAt: now }, "VERIFY_EMAIL", now)).toBe("expired")
    expect(evaluateToken(valid, "VERIFY_EMAIL", later)).toBe("expired")
  })
})

describe("resendWaitSeconds", () => {
  it("chưa gửi lần nào thì gửi được ngay", () => {
    expect(resendWaitSeconds(null, now)).toBe(0)
  })

  it("phải chờ đủ 60 giây", () => {
    expect(resendWaitSeconds(new Date(now.getTime() - 15_000), now)).toBe(45)
    expect(resendWaitSeconds(new Date(now.getTime() - 60_000), now)).toBe(0)
  })
})
