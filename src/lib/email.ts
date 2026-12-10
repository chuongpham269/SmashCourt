import "server-only"

import { render } from "@react-email/components"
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

/**
 * Gốc URL của web: APP_URL nếu có; trên Vercel thì lấy domain production do Vercel cung cấp;
 * cuối cùng là localhost khi dev.
 */
export function appBaseUrl(env: Record<string, string | undefined> = process.env): string {
  if (env.APP_URL) return env.APP_URL
  const vercelHost = env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL
  if (vercelHost) return `https://${vercelHost}`
  return "http://localhost:3000"
}

/** URL tuyệt đối tới một trang của web, dùng trong email. */
export function appUrl(path: string): string {
  return new URL(path, appBaseUrl()).toString()
}

export type EmailProvider = "brevo" | "resend"

/** Chọn dịch vụ gửi mail theo biến môi trường: Brevo nếu có BREVO_API_KEY, sau đó Resend. */
export function emailProvider(
  env: Record<string, string | undefined> = process.env
): EmailProvider | null {
  if (env.BREVO_API_KEY) return "brevo"
  if (env.RESEND_API_KEY) return "resend"
  return null
}

/** Tách "SmashCourt <a@b.com>" hoặc "a@b.com" thành tên và địa chỉ; sai dạng thì null. */
export function parseSender(from: string | undefined): { name?: string; email: string } | null {
  const value = from?.trim()
  if (!value) return null
  const match = value.match(/^(.*?)\s*<([^<>\s]+@[^<>\s]+)>$/)
  if (match) {
    const name = match[1].trim().replace(/^"|"$/g, "")
    return name ? { name, email: match[2] } : { email: match[2] }
  }
  return /^[^<>\s]+@[^<>\s]+$/.test(value) ? { email: value } : null
}

const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email"

/**
 * Gửi qua API giao dịch của Brevo (https://developers.brevo.com/reference/sendtransacemail).
 * Cần API key dạng "xkeysib-..." (SMTP key "xsmtpsib-..." không dùng được với API này) và
 * EMAIL_FROM là địa chỉ người gửi đã xác minh trong Brevo.
 */
export async function sendWithBrevo(
  input: {
    apiKey: string
    from: string | undefined
    to: string
    subject: string
    html: string
    text: string
  },
  fetchFn: typeof fetch = fetch
): Promise<boolean> {
  if (input.apiKey.startsWith("xsmtpsib-")) {
    console.error(
      "[email] BREVO_API_KEY đang là SMTP key (xsmtpsib-...). Hãy tạo API key (xkeysib-...) ở Brevo → SMTP & API → API Keys."
    )
    return false
  }
  const sender = parseSender(input.from)
  if (!sender) {
    console.error(
      "[email] Thiếu hoặc sai EMAIL_FROM. Brevo cần địa chỉ người gửi đã xác minh, ví dụ: SmashCourt <ban@gmail.com>"
    )
    return false
  }
  const response = await fetchFn(BREVO_ENDPOINT, {
    method: "POST",
    headers: {
      "api-key": input.apiKey,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender,
      to: [{ email: input.to }],
      subject: input.subject,
      htmlContent: input.html,
      textContent: input.text,
    }),
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) {
    // Không in api-key; chỉ in mã lỗi và thông báo Brevo trả về.
    const detail = await response.text().catch(() => "")
    console.error(`[email] Brevo báo lỗi ${response.status}: ${detail.slice(0, 300)}`)
    return false
  }
  return true
}

/**
 * Gửi email qua Brevo (nếu có BREVO_API_KEY) hoặc Resend (nếu có RESEND_API_KEY).
 * Không bao giờ ném lỗi: gửi mail thất bại không được làm hỏng nghiệp vụ chính.
 * Khi dev: luôn in nội dung (có link) ra terminal; chưa có khóa nào thì chỉ in, không gửi.
 */
export async function sendEmail({
  to,
  subject,
  react,
  text,
}: SendEmailInput): Promise<SendEmailResult> {
  // Chạy test: không bao giờ gửi mail thật (kể cả khi .env.local đã có API key).
  if (process.env.VITEST) return { ok: true, delivered: false }

  const isDev = process.env.NODE_ENV !== "production"
  if (isDev) {
    console.info(`\n[email] Tới: ${to}\n[email] Tiêu đề: ${subject}\n${text}\n`)
  }

  const provider = emailProvider()
  if (!provider) {
    if (!isDev)
      console.error(
        "[email] Chưa cấu hình BREVO_API_KEY hoặc RESEND_API_KEY, không gửi được email."
      )
    return isDev ? { ok: true, delivered: false } : { ok: false }
  }

  try {
    if (provider === "brevo") {
      const html = await render(react)
      const sent = await sendWithBrevo({
        apiKey: process.env.BREVO_API_KEY!,
        from: process.env.EMAIL_FROM,
        to,
        subject,
        html,
        text,
      })
      return sent ? { ok: true, delivered: true } : { ok: false }
    }

    const resend = new Resend(process.env.RESEND_API_KEY)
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
