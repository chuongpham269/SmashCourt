// @vitest-environment node
import { describe, expect, it } from "vitest"

import { appBaseUrl } from "./email"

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
