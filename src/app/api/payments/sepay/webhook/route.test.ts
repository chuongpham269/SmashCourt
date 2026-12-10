// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const handle = vi.fn()
vi.mock("@/lib/sepay", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/sepay")>()),
  handleSepayTransaction: (...args: unknown[]) => handle(...args),
}))

const { POST } = await import("./route")

const body = {
  id: 1,
  gateway: "MBBank",
  transactionDate: "2026-12-11 10:00:00",
  accountNumber: "0123456789",
  code: null,
  content: "SC7KQ2M9",
  transferType: "in",
  transferAmount: 240000,
  referenceCode: "FT1",
  description: "",
}

const request = (init: { auth?: string; body?: string }) =>
  new Request("http://localhost/api/payments/sepay/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(init.auth ? { authorization: init.auth } : {}),
    },
    body: init.body ?? JSON.stringify(body),
  })

describe("POST /api/payments/sepay/webhook", () => {
  beforeEach(() => {
    vi.stubEnv("SEPAY_WEBHOOK_API_KEY", "test-key")
    handle.mockReset()
  })
  afterEach(() => vi.unstubAllEnvs())

  it("sai khóa: 401, không xử lý", async () => {
    const res = await POST(request({ auth: "Apikey wrong" }))
    expect(res.status).toBe(401)
    expect(handle).not.toHaveBeenCalled()
  })

  it("chưa cấu hình khóa: từ chối mọi request", async () => {
    vi.stubEnv("SEPAY_WEBHOOK_API_KEY", "")
    expect((await POST(request({ auth: "Apikey " }))).status).toBe(401)
  })

  it("payload sai: 400", async () => {
    expect((await POST(request({ auth: "Apikey test-key", body: "{" }))).status).toBe(400)
    expect(
      (await POST(request({ auth: "Apikey test-key", body: JSON.stringify({ id: "x" }) }))).status
    ).toBe(400)
  })

  it("hợp lệ: trả đúng {success: true} cho SePay", async () => {
    handle.mockResolvedValue("confirmed")
    const res = await POST(request({ auth: "Apikey test-key" }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ success: true })
    expect(handle).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1, transferAmount: 240000 }),
      body
    )
  })

  it("lỗi database: 500 để SePay gửi lại", async () => {
    handle.mockRejectedValue(new Error("db down"))
    vi.spyOn(console, "error").mockImplementation(() => {})
    expect((await POST(request({ auth: "Apikey test-key" }))).status).toBe(500)
  })
})
