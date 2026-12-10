// IPN của VNPay: máy chủ VNPay gọi GET kèm kết quả giao dịch. Đây là nơi duy nhất cập nhật
// trạng thái thanh toán. Luôn trả HTTP 200 với JSON { RspCode, Message } theo tài liệu VNPay;
// VNPay gọi lại (tối đa 10 lần, cách 5 phút) khi nhận 01, 04, 97, 99 hoặc quá thời gian chờ.
import { type NextRequest, NextResponse } from "next/server"

import { handleVnpayIpn } from "@/lib/payments"

export async function GET(request: NextRequest) {
  const params = Object.fromEntries(request.nextUrl.searchParams)
  const response = await handleVnpayIpn(params)
  return NextResponse.json(response, { headers: { "Cache-Control": "no-store" } })
}
