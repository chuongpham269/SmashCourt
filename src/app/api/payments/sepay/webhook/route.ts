// Webhook SePay: báo mỗi giao dịch vào/ra tài khoản ngân hàng nhận tiền. Xem src/lib/sepay.ts.
// SePay coi là thành công khi nhận HTTP 200 với body đúng {"success": true} trong 30 giây.
import { NextResponse } from "next/server"

import { handleSepayTransaction, isSepayAuthorized, parseSepayPayload } from "@/lib/sepay"

const OK = () => NextResponse.json({ success: true })

export async function POST(request: Request) {
  if (!isSepayAuthorized(request.headers.get("authorization"), process.env.SEPAY_WEBHOOK_API_KEY)) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ success: false, message: "Invalid JSON" }, { status: 400 })
  }
  const txn = parseSepayPayload(body)
  if (!txn)
    return NextResponse.json({ success: false, message: "Invalid payload" }, { status: 400 })

  try {
    const outcome = await handleSepayTransaction(txn, body)
    console.info(`[sepay] giao dịch ${txn.id}: ${outcome}`)
    return OK()
  } catch (error) {
    console.error("[sepay] lỗi xử lý webhook", error)
    // Trả lỗi để SePay gửi lại (nếu bật "thử lại khi lỗi") hoặc admin gửi lại từ nhật ký webhook.
    return NextResponse.json({ success: false }, { status: 500 })
  }
}
