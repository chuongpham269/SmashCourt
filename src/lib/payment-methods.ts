// Cách thanh toán đang bật, theo biến môi trường (chỉ đọc ở server).
import "server-only"

import { vnpayConfig } from "@/lib/vnpay"
import { bankAccountFromEnv } from "@/lib/vietqr"

export function paymentMethods(env: Record<string, string | undefined> = process.env) {
  let vnpay = true
  try {
    vnpayConfig(env)
  } catch {
    vnpay = false
  }
  return {
    vnpay,
    // Chuyển khoản cần cả tài khoản nhận tiền lẫn khóa webhook SePay (để tự xác nhận đơn).
    bankTransfer: Boolean(bankAccountFromEnv(env) && env.SEPAY_WEBHOOK_API_KEY?.trim()),
  }
}
