"use server"

import { AuthError } from "next-auth"

import { EmailNotVerifiedError, signIn, signOut } from "@/auth"
import { ResetPasswordEmail, resetPasswordText } from "@/emails/reset-password"
import { VerifyEmail, verifyEmailText } from "@/emails/verify-email"
import { type ActionResult, invalidInput } from "@/lib/action-result"
import { writeAuditLog } from "@/lib/audit"
import { resendWaitSeconds } from "@/lib/auth-token-utils"
import { consumeAuthToken, createAuthToken, lastTokenSentAt } from "@/lib/auth-tokens"
import { db } from "@/lib/db"
import { appUrl, sendEmail } from "@/lib/email"
import { hashPassword } from "@/lib/password"
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  safeCallbackUrl,
} from "@/lib/validations/auth"

// ---------------------------------------------------------------------------
// Gửi mail
// ---------------------------------------------------------------------------

async function sendVerificationEmail(user: { id: string; name: string; email: string }) {
  const token = await createAuthToken(user.id, "VERIFY_EMAIL")
  const url = appUrl(`/xac-nhan-email?token=${token}`)
  return sendEmail({
    to: user.email,
    subject: "Xác nhận email tài khoản SmashCourt",
    react: VerifyEmail({ name: user.name, url }),
    text: verifyEmailText({ name: user.name, url }),
  })
}

async function sendResetPasswordEmail(user: { id: string; name: string; email: string }) {
  const token = await createAuthToken(user.id, "RESET_PASSWORD")
  const url = appUrl(`/dat-lai-mat-khau?token=${token}`)
  return sendEmail({
    to: user.email,
    subject: "Đặt lại mật khẩu SmashCourt",
    react: ResetPasswordEmail({ name: user.name, url }),
    text: resetPasswordText({ name: user.name, url }),
  })
}

function waitMessage(seconds: number) {
  return `Vui lòng chờ ${seconds} giây rồi thử lại.`
}

// ---------------------------------------------------------------------------
// Đăng ký
// ---------------------------------------------------------------------------

export async function registerAction(input: unknown): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)
  const { name, email, phone, password } = parsed.data

  const existing = await db.user.findUnique({ where: { email } })
  if (existing?.emailVerified) {
    return {
      ok: false,
      message: "Email này đã được đăng ký.",
      fieldErrors: { email: "Email này đã được đăng ký. Hãy đăng nhập hoặc dùng Quên mật khẩu." },
    }
  }

  if (existing) {
    // Tài khoản đã đăng ký nhưng chưa xác nhận: KHÔNG ghi đè mật khẩu (tránh người khác chiếm
    // tài khoản bằng cách đăng ký lại), chỉ gửi lại mail xác nhận cho chủ email.
    if (resendWaitSeconds(await lastTokenSentAt(existing.id, "VERIFY_EMAIL")) === 0) {
      await sendVerificationEmail(existing)
    }
    return {
      ok: true,
      message: `Email này đã đăng ký nhưng chưa xác nhận. Chúng tôi đã gửi lại link xác nhận tới ${email}.`,
    }
  }

  const user = await db.user.create({
    data: { name, email, phone, passwordHash: await hashPassword(password) },
  })
  await writeAuditLog({
    actorId: user.id,
    action: "user.register",
    entityType: "user",
    entityId: user.id,
    after: { name, email, phone: phone ?? null },
  })

  const sent = await sendVerificationEmail(user)
  if (!sent.ok) {
    return {
      ok: true,
      message:
        "Tạo tài khoản thành công nhưng chưa gửi được email xác nhận. Hãy thử đăng nhập để gửi lại.",
    }
  }
  return {
    ok: true,
    message: `Đã gửi email xác nhận tới ${email}. Bấm link trong email (hiệu lực 24 giờ) để kích hoạt tài khoản.`,
  }
}

// ---------------------------------------------------------------------------
// Đăng nhập / đăng xuất
// ---------------------------------------------------------------------------

export async function loginAction(
  input: unknown,
  callbackUrl?: string
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = loginSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)

  try {
    await signIn("credentials", { ...parsed.data, redirect: false })
  } catch (error) {
    if (error instanceof EmailNotVerifiedError) {
      return {
        ok: false,
        code: "email_not_verified",
        message: "Email chưa được xác nhận. Hãy bấm link trong email chúng tôi đã gửi.",
      }
    }
    if (error instanceof AuthError) {
      return { ok: false, message: "Email hoặc mật khẩu không đúng." }
    }
    throw error
  }

  return { ok: true, data: { redirectTo: safeCallbackUrl(callbackUrl) } }
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/" })
}

// ---------------------------------------------------------------------------
// Xác nhận email
// ---------------------------------------------------------------------------

export async function resendVerificationAction(input: unknown): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)

  const genericOk: ActionResult = {
    ok: true,
    message:
      "Nếu email cần xác nhận, chúng tôi đã gửi lại link. Hãy kiểm tra hộp thư (cả mục Spam).",
  }
  const user = await db.user.findUnique({ where: { email: parsed.data.email } })
  if (!user || user.emailVerified) return genericOk

  const wait = resendWaitSeconds(await lastTokenSentAt(user.id, "VERIFY_EMAIL"))
  if (wait > 0) return { ok: false, message: waitMessage(wait) }

  await sendVerificationEmail(user)
  return genericOk
}

// ---------------------------------------------------------------------------
// Quên / đặt lại mật khẩu
// ---------------------------------------------------------------------------

export async function forgotPasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)

  // Luôn trả cùng một câu, không tiết lộ email có tồn tại hay không.
  const genericOk: ActionResult = {
    ok: true,
    message: `Nếu ${parsed.data.email} đã đăng ký, chúng tôi đã gửi link đặt lại mật khẩu (hiệu lực 1 giờ). Hãy kiểm tra hộp thư, cả mục Spam.`,
  }
  const user = await db.user.findUnique({ where: { email: parsed.data.email } })
  if (!user) return genericOk

  const wait = resendWaitSeconds(await lastTokenSentAt(user.id, "RESET_PASSWORD"))
  if (wait > 0) return { ok: false, message: waitMessage(wait) }

  await sendResetPasswordEmail(user)
  return genericOk
}

export async function resetPasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)

  const result = await consumeAuthToken(parsed.data.token, "RESET_PASSWORD")
  if (!result.ok) {
    return {
      ok: false,
      code: "invalid_token",
      message:
        result.reason === "expired"
          ? "Link đặt lại mật khẩu đã hết hạn. Hãy yêu cầu link mới."
          : "Link đặt lại mật khẩu không hợp lệ hoặc đã được dùng. Hãy yêu cầu link mới.",
    }
  }

  const user = await db.user.findUnique({ where: { id: result.userId } })
  if (!user) return { ok: false, code: "invalid_token", message: "Tài khoản không còn tồn tại." }

  await db.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(parsed.data.password),
      // Bấm được link trong email nghĩa là sở hữu email đó.
      emailVerified: user.emailVerified ?? new Date(),
    },
  })
  await writeAuditLog({
    actorId: user.id,
    action: "user.reset_password",
    entityType: "user",
    entityId: user.id,
  })
  return { ok: true, message: "Đặt lại mật khẩu thành công. Hãy đăng nhập bằng mật khẩu mới." }
}
