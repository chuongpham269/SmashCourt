// Lịch chạy mỗi phút (pg_cron + pg_net, xem docs/sql/pg-cron-expire-bookings.sql) gọi route này
// để nhả đơn quá hạn giữ chỗ và gửi thông báo/email cho khách.
// Bảo vệ bằng header "Authorization: Bearer <CRON_SECRET>".
import { timingSafeEqual } from "node:crypto"
import { type NextRequest, NextResponse } from "next/server"

import { expireOverdueBookings } from "@/lib/expire-bookings"

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const given = Buffer.from(request.headers.get("authorization") ?? "")
  const expected = Buffer.from(`Bearer ${secret}`)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

async function handle(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }
  try {
    const expired = await expireOverdueBookings()
    return NextResponse.json({ expired }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("[cron] lỗi khi nhả đơn quá hạn", error)
    return NextResponse.json({ error: "failed" }, { status: 500 })
  }
}

export const GET = handle
export const POST = handle
