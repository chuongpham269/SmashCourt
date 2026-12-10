// @vitest-environment node
import { render } from "@react-email/components"
import { describe, expect, it } from "vitest"

import { type BookingEmailKind, renderBookingEmail } from "./booking-emails"

const common = {
  name: "Nguyễn Văn An",
  url: "https://example.com/tai-khoan/don-dat/SCAB12CD",
  booking: {
    code: "SCAB12CD",
    court: "Sân 2 · Cầu lông",
    date: "Thứ sáu 11/12/2026",
    time: "18:00–19:30",
    total: "180.000 ₫",
  },
}

const kinds: BookingEmailKind[] = [
  { kind: "confirmed" },
  { kind: "payment_failed", reason: "Khách hàng hủy giao dịch." },
  { kind: "expired" },
  { kind: "cancelled", by: "customer" },
  { kind: "cancelled", by: "late_payment" },
  { kind: "refunded" },
]

describe("email đơn đặt sân", () => {
  it.each(kinds)("$kind: tiêu đề có mã đơn, HTML và chữ thuần có đủ thông tin", async (kind) => {
    const email = renderBookingEmail({ ...kind, ...common })
    expect(email.subject).toContain("SCAB12CD")
    const html = await render(email.react)
    for (const part of ["SCAB12CD", "Sân 2 · Cầu lông", "18:00–19:30", "180.000 ₫", common.url]) {
      expect(html).toContain(part)
      expect(email.text).toContain(part)
    }
    expect(html).toContain('lang="vi"')
  })

  it("email thanh toán lỗi có lý do VNPay, email hủy nói rõ hoàn tiền thủ công", () => {
    expect(
      renderBookingEmail({ kind: "payment_failed", reason: "Thẻ hết hạn.", ...common }).text
    ).toContain("Thẻ hết hạn.")
    expect(renderBookingEmail({ kind: "cancelled", by: "customer", ...common }).text).toMatch(
      /hoàn lại thủ công/
    )
  })
})
