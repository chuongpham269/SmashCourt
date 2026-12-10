// @vitest-environment node
import { describe, expect, it } from "vitest"

import { extractBookingCode, isSepayAuthorized, parseSepayPayload } from "./sepay"

describe("isSepayAuthorized", () => {
  it("chỉ nhận đúng 'Apikey <khóa>'", () => {
    expect(isSepayAuthorized("Apikey abc123", "abc123")).toBe(true)
    expect(isSepayAuthorized("Apikey abc124", "abc123")).toBe(false)
    expect(isSepayAuthorized("Bearer abc123", "abc123")).toBe(false)
    expect(isSepayAuthorized(null, "abc123")).toBe(false)
  })
  it("chưa cấu hình khóa thì từ chối", () => {
    expect(isSepayAuthorized("Apikey ", undefined)).toBe(false)
    expect(isSepayAuthorized("Apikey ", "")).toBe(false)
  })
})

describe("parseSepayPayload", () => {
  const sample = {
    id: 92704,
    gateway: "MBBank",
    transactionDate: "2026-12-11 11:08:33",
    accountNumber: "0123456789",
    subAccount: "",
    code: null,
    content: "SC7KQ2M9 chuyen tien",
    transferType: "in",
    description: "",
    transferAmount: 240000,
    accumulated: 0,
    referenceCode: "FT26345",
  }
  it("đọc payload mẫu", () => {
    expect(parseSepayPayload(sample)).toMatchObject({
      id: 92704,
      transferAmount: 240000,
      code: null,
    })
  })
  it("từ chối payload sai", () => {
    expect(parseSepayPayload(null)).toBeNull()
    expect(parseSepayPayload({ ...sample, id: "abc" })).toBeNull()
    expect(parseSepayPayload({ ...sample, transferAmount: -1 })).toBeNull()
    expect(parseSepayPayload({ ...sample, transferType: "x" })).toBeNull()
  })
})

describe("extractBookingCode", () => {
  const t = (content: string, code: string | null = null, description = "") => ({
    content,
    code,
    description,
  })
  it("tìm mã đơn dù ngân hàng thêm chữ hoặc viết thường", () => {
    expect(extractBookingCode(t("MBVCB.123.sc7kq2m9.CT tu 0123"))).toBe("SC7KQ2M9")
    expect(extractBookingCode(t("abc", "SC7KQ2M9"))).toBe("SC7KQ2M9")
    expect(extractBookingCode(t("", null, "NGUYEN VAN A chuyen SC7KQ2M9"))).toBe("SC7KQ2M9")
  })
  it("không có mã hoặc có hai mã khác nhau thì không đoán", () => {
    expect(extractBookingCode(t("chuyen tien san"))).toBeNull()
    expect(extractBookingCode(t("SC7KQ2M9 SC2222AA"))).toBeNull()
    expect(extractBookingCode(t("SC7KQ2M9 SC7KQ2M9"))).toBe("SC7KQ2M9")
  })
})
