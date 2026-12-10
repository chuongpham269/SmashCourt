import { createHmac } from "node:crypto"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  buildPaymentUrl,
  formatVnpDate,
  phpUrlEncode,
  sign,
  signData,
  toVnpText,
  verifySignature,
  vnpayConfig,
  VnpayConfigError,
} from "./vnpay"

const SECRET = "TESTSECRETKEY1234567890ABCDEFGHIJ"
const config = {
  tmnCode: "TESTCODE",
  hashSecret: SECRET,
  paymentUrl: "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
  returnUrl: "http://localhost:3000/thanh-toan/ket-qua",
}

describe("phpUrlEncode", () => {
  it("giống urlencode() của PHP", () => {
    expect(phpUrlEncode("Thanh toan don SC123")).toBe("Thanh+toan+don+SC123")
    expect(phpUrlEncode("http://localhost:3000/a?b=1")).toBe(
      "http%3A%2F%2Flocalhost%3A3000%2Fa%3Fb%3D1"
    )
    expect(phpUrlEncode("a!b'c(d)e*f~g")).toBe("a%21b%27c%28d%29e%2Af%7Eg")
    expect(phpUrlEncode("A-Z_a.z")).toBe("A-Z_a.z")
  })
})

describe("signData / sign", () => {
  const params = {
    vnp_TxnRef: "SCABC123X",
    vnp_Amount: "57000000",
    vnp_OrderInfo: "Thanh toan don SCABC123",
    vnp_SecureHash: "bo-qua",
    vnp_SecureHashType: "HmacSHA512",
    vnp_BankCode: "",
    other: "khong-ky",
  }

  it("sắp xếp tên tham số, bỏ chữ ký, tham số rỗng và tham số không phải vnp_", () => {
    expect(signData(params)).toBe(
      "vnp_Amount=57000000&vnp_OrderInfo=Thanh+toan+don+SCABC123&vnp_TxnRef=SCABC123X"
    )
  })

  it("HMAC-SHA512 dạng hex trên chuỗi đã ký", () => {
    const expected = createHmac("sha512", SECRET)
      .update("vnp_Amount=57000000&vnp_OrderInfo=Thanh+toan+don+SCABC123&vnp_TxnRef=SCABC123X")
      .digest("hex")
    expect(sign(params, SECRET)).toBe(expected)
    expect(expected).toHaveLength(128)
  })
})

describe("verifySignature", () => {
  const params = {
    vnp_Amount: "57000000",
    vnp_ResponseCode: "00",
    vnp_TransactionStatus: "00",
    vnp_TxnRef: "SCABC123X",
    vnp_OrderInfo: "Thanh toan don SCABC123",
  }
  const signed = { ...params, vnp_SecureHash: sign(params, SECRET), vnp_SecureHashType: "SHA512" }

  it("chữ ký đúng (chữ hoa hay thường đều được)", () => {
    expect(verifySignature(signed, SECRET)).toBe(true)
    expect(
      verifySignature({ ...signed, vnp_SecureHash: signed.vnp_SecureHash.toUpperCase() }, SECRET)
    ).toBe(true)
  })

  it("sửa bất kỳ giá trị nào, sai khóa hoặc thiếu chữ ký: không hợp lệ", () => {
    expect(verifySignature({ ...signed, vnp_Amount: "100" }, SECRET)).toBe(false)
    expect(verifySignature({ ...signed, vnp_ResponseCode: "24" }, SECRET)).toBe(false)
    expect(verifySignature(signed, "khoa-khac")).toBe(false)
    expect(verifySignature({ ...params }, SECRET)).toBe(false)
    expect(verifySignature({ ...signed, vnp_SecureHash: "zz" }, SECRET)).toBe(false)
  })
})

describe("formatVnpDate", () => {
  const original = process.env.TZ
  beforeAll(() => {
    process.env.TZ = "America/Los_Angeles"
  })
  afterAll(() => {
    process.env.TZ = original
  })

  it("theo giờ Việt Nam dù máy chủ ở múi giờ khác", () => {
    expect(formatVnpDate(new Date("2026-12-10T17:05:09Z"))).toBe("20261211000509")
  })
})

describe("toVnpText", () => {
  it("bỏ dấu và ký tự đặc biệt", () => {
    expect(toVnpText("Thanh toán đơn SC7KQ2M9 - Sân 2 (Tennis)")).toBe(
      "Thanh toan don SC7KQ2M9 San 2 Tennis"
    )
  })
})

describe("buildPaymentUrl", () => {
  const url = new URL(
    buildPaymentUrl(
      {
        txnRef: "SCABC123X",
        amount: 570_000,
        orderInfo: "Thanh toán đơn SCABC123",
        ipAddr: "127.0.0.1",
        createdAt: new Date("2026-12-10T13:00:00Z"),
        expiresAt: new Date("2026-12-10T13:15:00Z"),
      },
      config
    )
  )
  const params = Object.fromEntries(url.searchParams)

  it("đủ tham số bắt buộc, số tiền nhân 100, giờ GMT+7", () => {
    expect(url.origin + url.pathname).toBe(config.paymentUrl)
    expect(params).toMatchObject({
      vnp_Version: "2.1.0",
      vnp_Command: "pay",
      vnp_TmnCode: "TESTCODE",
      vnp_Amount: "57000000",
      vnp_CurrCode: "VND",
      vnp_TxnRef: "SCABC123X",
      vnp_OrderInfo: "Thanh toan don SCABC123",
      vnp_OrderType: "other",
      vnp_Locale: "vn",
      vnp_ReturnUrl: config.returnUrl,
      vnp_IpAddr: "127.0.0.1",
      vnp_CreateDate: "20261210200000",
      vnp_ExpireDate: "20261210201500",
    })
  })

  it("chữ ký trong URL kiểm tra lại được", () => {
    expect(verifySignature(params, SECRET)).toBe(true)
  })

  it("từ chối số tiền không hợp lệ", () => {
    expect(() =>
      buildPaymentUrl(
        {
          txnRef: "X",
          amount: 0,
          orderInfo: "x",
          ipAddr: "1.1.1.1",
          createdAt: new Date(),
          expiresAt: new Date(),
        },
        config
      )
    ).toThrow()
  })
})

describe("vnpayConfig", () => {
  it("thiếu mã hoặc khóa thì báo lỗi; URL return mặc định theo domain ứng dụng", () => {
    expect(() => vnpayConfig({})).toThrow(VnpayConfigError)
    expect(
      vnpayConfig({ VNPAY_TMN_CODE: "A", VNPAY_HASH_SECRET: "B", APP_URL: "https://x.vn" })
    ).toMatchObject({ returnUrl: expect.stringMatching(/\/thanh-toan\/ket-qua$/) })
  })
})
