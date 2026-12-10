// @vitest-environment node
import { describe, expect, it } from "vitest"

import { generateBookingCode, isBookingCode } from "./booking-code"

describe("generateBookingCode", () => {
  it("có dạng SC + 6 ký tự, không chứa ký tự dễ nhầm", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateBookingCode()
      expect(code).toMatch(/^SC[A-Z2-9]{6}$/)
      expect(code.slice(2)).not.toMatch(/[01OIL]/)
      expect(isBookingCode(code)).toBe(true)
    }
  })

  it("hầu như không trùng nhau", () => {
    const codes = new Set(Array.from({ length: 2000 }, generateBookingCode))
    expect(codes.size).toBeGreaterThan(1995)
  })

  it("nhận diện mã sai", () => {
    expect(isBookingCode("SC12345O")).toBe(false)
    expect(isBookingCode("AB7KQ2M9")).toBe(false)
  })
})
