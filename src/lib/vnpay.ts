// VNPay PAY v2.1.0 (sandbox): tạo URL thanh toán, ký và kiểm tra chữ ký HMAC-SHA512.
// Tài liệu: https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html
//
// Cách ký (theo mẫu PHP/Java chính thức của VNPay):
//   1. Lấy các tham số vnp_* có giá trị, bỏ vnp_SecureHash và vnp_SecureHashType.
//   2. Sắp xếp theo tên tham số tăng dần.
//   3. Nối "key=value" bằng "&", value mã hóa kiểu urlencode của PHP (dấu cách thành "+").
//   4. HMAC-SHA512 với HASH_SECRET, kết quả dạng hex.
// Lưu ý: mẫu Node.js trên trang VNPay ký chuỗi KHÔNG mã hóa, sẽ sai chữ ký khi thông tin có dấu
// cách hoặc ký tự đặc biệt; ở đây làm theo mẫu PHP/Java.

import { createHmac, timingSafeEqual } from "node:crypto"

import { appUrl } from "@/lib/email"
import { VN_OFFSET_MINUTES } from "@/lib/time"

export type VnpParams = Record<string, string>

export type VnpayConfig = {
  tmnCode: string
  hashSecret: string
  paymentUrl: string
  returnUrl: string
}

export class VnpayConfigError extends Error {}

/** Đọc cấu hình từ biến môi trường. Thiếu mã hoặc khóa bí mật thì báo lỗi rõ ràng. */
export function vnpayConfig(env: Record<string, string | undefined> = process.env): VnpayConfig {
  const tmnCode = env.VNPAY_TMN_CODE?.trim()
  const hashSecret = env.VNPAY_HASH_SECRET?.trim()
  if (!tmnCode || !hashSecret) {
    throw new VnpayConfigError(
      "Chưa cấu hình VNPAY_TMN_CODE và VNPAY_HASH_SECRET (xem docs/VNPAY.md)."
    )
  }
  return {
    tmnCode,
    hashSecret,
    paymentUrl: env.VNPAY_URL?.trim() || "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
    returnUrl: env.VNPAY_RETURN_URL?.trim() || appUrl("/thanh-toan/ket-qua"),
  }
}

/** Mã hóa giống urlencode() của PHP: chỉ giữ A-Z a-z 0-9 - _ . ; dấu cách thành "+". */
export function phpUrlEncode(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, "+")
}

/** Chuỗi dữ liệu để ký: các tham số vnp_* đã sắp xếp, trừ chữ ký. */
export function signData(params: VnpParams): string {
  return Object.keys(params)
    .filter(
      (key) =>
        key.startsWith("vnp_") &&
        key !== "vnp_SecureHash" &&
        key !== "vnp_SecureHashType" &&
        params[key] !== undefined &&
        params[key] !== ""
    )
    .sort()
    .map((key) => `${phpUrlEncode(key)}=${phpUrlEncode(params[key])}`)
    .join("&")
}

export function sign(params: VnpParams, hashSecret: string): string {
  return createHmac("sha512", hashSecret).update(signData(params), "utf8").digest("hex")
}

/** Kiểm tra chữ ký VNPay gửi về (IPN hoặc trang return). So sánh an toàn theo thời gian. */
export function verifySignature(params: VnpParams, hashSecret: string): boolean {
  const received = params.vnp_SecureHash
  if (!received || !/^[0-9a-fA-F]+$/.test(received)) return false
  const expected = Buffer.from(sign(params, hashSecret), "hex")
  const actual = Buffer.from(received, "hex")
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

/** "yyyyMMddHHmmss" theo giờ Việt Nam (GMT+7), không phụ thuộc múi giờ máy chủ. */
export function formatVnpDate(date: Date): string {
  const vn = new Date(date.getTime() + VN_OFFSET_MINUTES * 60_000)
  const pad = (n: number) => String(n).padStart(2, "0")
  return (
    `${vn.getUTCFullYear()}${pad(vn.getUTCMonth() + 1)}${pad(vn.getUTCDate())}` +
    `${pad(vn.getUTCHours())}${pad(vn.getUTCMinutes())}${pad(vn.getUTCSeconds())}`
  )
}

/** Bỏ dấu tiếng Việt và ký tự đặc biệt (vnp_OrderInfo chỉ nhận chữ không dấu). */
export function toVnpText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 255)
}

export function buildPaymentUrl(
  input: {
    txnRef: string
    /** Số tiền VND (chưa nhân 100). */
    amount: number
    orderInfo: string
    ipAddr: string
    createdAt: Date
    expiresAt: Date
  },
  config: VnpayConfig
): string {
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    throw new Error("Số tiền thanh toán không hợp lệ")
  }
  const params: VnpParams = {
    vnp_Version: "2.1.0",
    vnp_Command: "pay",
    vnp_TmnCode: config.tmnCode,
    vnp_Amount: String(input.amount * 100),
    vnp_CurrCode: "VND",
    vnp_TxnRef: input.txnRef,
    vnp_OrderInfo: toVnpText(input.orderInfo),
    vnp_OrderType: "other",
    vnp_Locale: "vn",
    vnp_ReturnUrl: config.returnUrl,
    vnp_IpAddr: input.ipAddr,
    vnp_CreateDate: formatVnpDate(input.createdAt),
    vnp_ExpireDate: formatVnpDate(input.expiresAt),
  }
  const query = `${signData(params)}&vnp_SecureHash=${sign(params, config.hashSecret)}`
  return `${config.paymentUrl}?${query}`
}

/** Giao dịch thành công: cả mã phản hồi và trạng thái giao dịch đều "00". */
export function isVnpSuccess(params: VnpParams): boolean {
  return params.vnp_ResponseCode === "00" && params.vnp_TransactionStatus === "00"
}

/** Ý nghĩa các mã lỗi thường gặp (bảng mã lỗi VNPay), để hiện cho khách. */
export const VNP_RESPONSE_MESSAGES: Record<string, string> = {
  "00": "Giao dịch thành công.",
  "07": "Giao dịch bị nghi ngờ, ngân hàng đang kiểm tra.",
  "09": "Thẻ/tài khoản chưa đăng ký dịch vụ Internet Banking.",
  "10": "Xác thực thông tin thẻ/tài khoản sai quá 3 lần.",
  "11": "Hết thời gian chờ thanh toán.",
  "12": "Thẻ/tài khoản bị khóa.",
  "13": "Nhập sai mật khẩu xác thực giao dịch (OTP).",
  "24": "Bạn đã hủy giao dịch.",
  "51": "Tài khoản không đủ số dư.",
  "65": "Tài khoản đã vượt quá hạn mức giao dịch trong ngày.",
  "75": "Ngân hàng thanh toán đang bảo trì.",
  "79": "Nhập sai mật khẩu thanh toán quá số lần quy định.",
  "99": "Lỗi không xác định.",
}

/** Phản hồi IPN theo đúng định dạng VNPay yêu cầu. */
export const IPN_RESPONSES = {
  success: { RspCode: "00", Message: "Confirm Success" },
  orderNotFound: { RspCode: "01", Message: "Order not found" },
  alreadyConfirmed: { RspCode: "02", Message: "Order already confirmed" },
  invalidAmount: { RspCode: "04", Message: "invalid amount" },
  invalidSignature: { RspCode: "97", Message: "Invalid signature" },
  unknownError: { RspCode: "99", Message: "Unknow error" },
} as const

export type IpnResponse = (typeof IPN_RESPONSES)[keyof typeof IPN_RESPONSES]
