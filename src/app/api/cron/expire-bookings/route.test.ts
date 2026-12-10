// @vitest-environment node
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const expireOverdueBookings = vi.fn(async () => 3)
vi.mock("@/lib/expire-bookings", () => ({ expireOverdueBookings }))

const { GET, POST } = await import("./route")

const call = (handler: typeof GET, auth?: string) =>
  handler(
    new NextRequest("http://localhost/api/cron/expire-bookings", {
      headers: auth ? { authorization: auth } : {},
    })
  )

describe("/api/cron/expire-bookings", () => {
  const saved = process.env.CRON_SECRET
  beforeEach(() => {
    process.env.CRON_SECRET = "secret-for-test"
    expireOverdueBookings.mockClear()
  })
  afterEach(() => {
    process.env.CRON_SECRET = saved
  })

  it("thiếu hoặc sai bí mật: 401, không chạy gì", async () => {
    expect((await call(GET)).status).toBe(401)
    expect((await call(GET, "Bearer wrong")).status).toBe(401)
    expect(expireOverdueBookings).not.toHaveBeenCalled()
  })

  it("chưa cấu hình CRON_SECRET: luôn 401", async () => {
    delete process.env.CRON_SECRET
    expect((await call(GET, "Bearer ")).status).toBe(401)
    expect((await call(GET, "Bearer undefined")).status).toBe(401)
  })

  it("đúng bí mật: nhả đơn và trả số đơn đã nhả", async () => {
    const res = await call(POST, "Bearer secret-for-test")
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ expired: 3 })
    expect(expireOverdueBookings).toHaveBeenCalledOnce()
  })
})
