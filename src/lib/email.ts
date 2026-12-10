import "server-only"

import type { ReactElement } from "react"
import { Resend } from "resend"

export type SendEmailInput = {
  to: string
  subject: string
  react: ReactElement
  /** Bản chữ thuần: dùng cho trình đọc mail không hiển thị HTML và để in ra log khi dev. */
  text: string
}

export type SendEmailResult = { ok: true; delivered: boolean } | { ok: false }

const DEFAULT_FROM = "SmashCourt <onboarding@resend.dev>"

/** URL tuyệt đối tới một trang của web, dùng trong email. */
export function appUrl(path: string): string {
  return new URL(path, process.env.APP_URL || "http://localhost:3000").toString()
}

/**
 * Gửi email qua Resend. Không bao giờ ném lỗi: gửi mail thất bại không được làm hỏng nghiệp vụ chính.
 * Khi dev: luôn in nội dung (có link) ra terminal; chưa có RESEND_API_KEY thì chỉ in, không gửi.
 */
export async function sendEmail({
  to,
  subject,
  react,
  text,
}: SendEmailInput): Promise<SendEmailResult> {
  const isDev = process.env.NODE_ENV !== "production"
  if (isDev) {
    console.info(`\n[email] Tới: ${to}\n[email] Tiêu đề: ${subject}\n${text}\n`)
  }

  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) {
    if (!isDev) console.error("[email] Chưa cấu hình RESEND_API_KEY, không gửi được email.")
    return isDev ? { ok: true, delivered: false } : { ok: false }
  }

  try {
    const resend = new Resend(apiKey)
    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM || DEFAULT_FROM,
      to,
      subject,
      react,
      text,
    })
    if (error) {
      console.error("[email] Resend báo lỗi:", error)
      return { ok: false }
    }
    return { ok: true, delivered: true }
  } catch (error) {
    console.error("[email] Gửi email thất bại:", error)
    return { ok: false }
  }
}
