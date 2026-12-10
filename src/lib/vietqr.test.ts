import { describe, expect, it } from "vitest"

import { bankAccountFromEnv, buildVietQrPayload, crc16, sanitizeTransferContent } from "./vietqr"

/** Tách chuỗi EMV thành { mã: giá trị } (một cấp). */
function parseTlv(text: string): Record<string, string> {
  const out: Record<string, string> = {}
  let i = 0
  while (i < text.length) {
    const id = text.slice(i, i + 2)
    const len = Number(text.slice(i + 2, i + 4))
    out[id] = text.slice(i + 4, i + 4 + len)
    i += 4 + len
  }
  return out
}

describe("crc16", () => {
  it("đúng giá trị kiểm tra chuẩn của CRC-16/CCITT-FALSE", () => {
    expect(crc16("123456789")).toBe("29B1")
  })
})

describe("buildVietQrPayload", () => {
  const payload = buildVietQrPayload({
    bin: "970422",
    accountNo: "0123456789",
    amount: 240000,
    content: "SC7KQ2M9",
  })

  it("đủ các trường theo chuẩn VietQR và CRC khớp", () => {
    const top = parseTlv(payload)
    expect(top["00"]).toBe("01")
    expect(top["01"]).toBe("12") // mã QR động (có số tiền)
    expect(top["53"]).toBe("704") // VND
    expect(top["54"]).toBe("240000")
    expect(top["58"]).toBe("VN")
    expect(parseTlv(top["62"])["08"]).toBe("SC7KQ2M9")

    const merchant = parseTlv(top["38"])
    expect(merchant["00"]).toBe("A000000727")
    expect(merchant["02"]).toBe("QRIBFTTA")
    expect(parseTlv(merchant["01"])).toEqual({ "00": "970422", "01": "0123456789" })

    expect(payload.slice(-8, -4)).toBe("6304")
    expect(crc16(payload.slice(0, -4))).toBe(payload.slice(-4))
  })

  it("từ chối số tiền không hợp lệ", () => {
    expect(() =>
      buildVietQrPayload({ bin: "970422", accountNo: "1", amount: 0, content: "x" })
    ).toThrow()
  })
})

describe("sanitizeTransferContent", () => {
  it("bỏ dấu và ký tự lạ", () => {
    expect(sanitizeTransferContent("Đặt sân #SC7KQ2M9!")).toBe("Dat san SC7KQ2M9")
  })
})

describe("bankAccountFromEnv", () => {
  const env = {
    VIETQR_BANK: "mb",
    VIETQR_ACCOUNT_NO: "0123456789",
    VIETQR_ACCOUNT_NAME: "Nguyen Van A",
  }

  it("nhận mã ngắn của ngân hàng", () => {
    expect(bankAccountFromEnv(env)).toEqual({
      bin: "970422",
      bankName: "MB Bank",
      accountNo: "0123456789",
      accountName: "NGUYEN VAN A",
    })
  })

  it("nhận mã BIN", () => {
    expect(bankAccountFromEnv({ ...env, VIETQR_BANK: "970436" })?.bankName).toBe("Vietcombank")
  })

  it("nhận tài khoản ảo (VA) có chữ cái", () => {
    expect(
      bankAccountFromEnv({ ...env, VIETQR_BANK: "BIDV", VIETQR_ACCOUNT_NO: "96247ab123" })
    ).toMatchObject({
      bin: "970418",
      accountNo: "96247AB123",
    })
  })

  it("thiếu hoặc sai thông tin thì tắt chuyển khoản", () => {
    expect(bankAccountFromEnv({})).toBeNull()
    expect(bankAccountFromEnv({ ...env, VIETQR_BANK: "XYZ" })).toBeNull()
    expect(bankAccountFromEnv({ ...env, VIETQR_ACCOUNT_NO: "12-34" })).toBeNull()
  })
})
