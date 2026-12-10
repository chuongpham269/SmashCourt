// @vitest-environment node
import { describe, expect, it, vi, afterEach } from "vitest"

import { appBaseUrl, emailProvider, parseSender, sendWithBrevo } from "./email"

describe("appBaseUrl", () => {
  it("ưu tiên APP_URL", () => {
    expect(appBaseUrl({ APP_URL: "https://smashcourt.vn", VERCEL_URL: "x.vercel.app" })).toBe(
      "https://smashcourt.vn"
    )
  })

  it("trên Vercel thì dùng domain production, không dùng domain của từng lần deploy", () => {
    expect(
      appBaseUrl({
        VERCEL_PROJECT_PRODUCTION_URL: "smashcourt.vercel.app",
        VERCEL_URL: "smashcourt-abc123.vercel.app",
      })
    ).toBe("https://smashcourt.vercel.app")
  })

  it("mặc định là localhost khi dev", () => {
    expect(appBaseUrl({})).toBe("http://localhost:3000")
  })
})

describe("emailProvider", () => {
  it("ưu tiên Brevo, sau đó Resend, không có khóa thì null", () => {
    expect(emailProvider({ BREVO_API_KEY: "k", RESEND_API_KEY: "r" })).toBe("brevo")
    expect(emailProvider({ RESEND_API_KEY: "r" })).toBe("resend")
    expect(emailProvider({})).toBeNull()
  })
})

describe("parseSender", () => {
  it("tách tên và địa chỉ", () => {
    expect(parseSender("SmashCourt <a@gmail.com>")).toEqual({
      name: "SmashCourt",
      email: "a@gmail.com",
    })
    expect(parseSender('"Smash Court" <a@gmail.com>')).toEqual({
      name: "Smash Court",
      email: "a@gmail.com",
    })
    expect(parseSender("a@gmail.com")).toEqual({ email: "a@gmail.com" })
    expect(parseSender("<a@gmail.com>")).toEqual({ email: "a@gmail.com" })
  })
  it("trống hoặc sai dạng thì null", () => {
    expect(parseSender(undefined)).toBeNull()
    expect(parseSender("  ")).toBeNull()
    expect(parseSender("SmashCourt")).toBeNull()
  })
})

describe("sendWithBrevo", () => {
  const input = {
    apiKey: "xkeysib-test",
    from: "SmashCourt <a@gmail.com>",
    to: "khach@example.com",
    subject: "Tiêu đề",
    html: "<p>Xin chào</p>",
    text: "Xin chào",
  }
  afterEach(() => vi.restoreAllMocks())

  it("gọi đúng API Brevo với api-key, người gửi, người nhận và nội dung", async () => {
    const fetchFn = vi.fn(async () => new Response('{"messageId":"x"}', { status: 201 }))
    expect(await sendWithBrevo(input, fetchFn)).toBe(true)
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("https://api.brevo.com/v3/smtp/email")
    expect((init.headers as Record<string, string>)["api-key"]).toBe("xkeysib-test")
    expect(JSON.parse(init.body as string)).toEqual({
      sender: { name: "SmashCourt", email: "a@gmail.com" },
      to: [{ email: "khach@example.com" }],
      subject: "Tiêu đề",
      htmlContent: "<p>Xin chào</p>",
      textContent: "Xin chào",
    })
  })

  it("Brevo trả lỗi: false, ghi log nhưng không lộ api-key", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    const fetchFn = vi.fn(async () => new Response('{"code":"unauthorized"}', { status: 401 }))
    expect(await sendWithBrevo(input, fetchFn)).toBe(false)
    expect(String(log.mock.calls[0][0])).toContain("401")
    expect(String(log.mock.calls[0][0])).not.toContain("xkeysib-test")
  })

  it("SMTP key hoặc thiếu EMAIL_FROM: không gọi API, báo cách sửa", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    const fetchFn = vi.fn()
    expect(await sendWithBrevo({ ...input, apiKey: "xsmtpsib-abc" }, fetchFn)).toBe(false)
    expect(await sendWithBrevo({ ...input, from: "" }, fetchFn)).toBe(false)
    expect(fetchFn).not.toHaveBeenCalled()
    expect(String(log.mock.calls[0][0])).toMatch(/xkeysib/)
    expect(String(log.mock.calls[1][0])).toMatch(/EMAIL_FROM/)
  })
})
