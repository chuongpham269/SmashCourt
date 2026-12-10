"use server"

import { type ActionResult, invalidInput } from "@/lib/action-result"
import { createBooking } from "@/lib/create-booking"
import { getCurrentUser } from "@/lib/session"
import { vnDateTime } from "@/lib/time"
import { createBookingSchema } from "@/lib/validations/booking"

export async function createBookingAction(
  input: unknown
): Promise<ActionResult<{ redirectTo: string }>> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, message: "Phiên đăng nhập đã hết, vui lòng đăng nhập lại." }

  const parsed = createBookingSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)
  const { courtId, date, start, end } = parsed.data

  const result = await createBooking({
    userId: user.id,
    courtId,
    startAt: vnDateTime(date, start),
    endAt: vnDateTime(date, end),
  })
  if (!result.ok) return { ok: false, code: result.code, message: result.message }

  return {
    ok: true,
    data: { redirectTo: `/tai-khoan/don-dat/${result.booking.code}` },
  }
}
