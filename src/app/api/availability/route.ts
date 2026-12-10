// GET /api/availability?sport=cau-long&date=2027-01-04
// Trả về lưới lịch trống của các sân thuộc môn đó trong ngày đó. Công khai (khách chưa đăng nhập
// cũng xem được), chỉ trả trạng thái từng ô, không lộ thông tin người đặt.
import { type NextRequest, NextResponse } from "next/server"

import { getAvailability } from "@/lib/availability-data"
import { availabilityQuerySchema } from "@/lib/validations/availability"

export async function GET(request: NextRequest) {
  const now = new Date()
  const params = Object.fromEntries(request.nextUrl.searchParams)
  const parsed = availabilityQuerySchema(now).safeParse(params)

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((issue) => issue.message).join("; ") },
      { status: 400 }
    )
  }

  const grid = await getAvailability(parsed.data.sport.code, parsed.data.date, now)
  return NextResponse.json(
    { sport: parsed.data.sport.slug, generatedAt: now.toISOString(), ...grid },
    { headers: { "Cache-Control": "no-store" } }
  )
}
