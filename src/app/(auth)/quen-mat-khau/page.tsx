import type { Metadata } from "next"

import { AuthHeading } from "@/components/auth/auth-heading"
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form"

export const metadata: Metadata = { title: "Quên mật khẩu" }

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading
        title="Quên mật khẩu"
        description="Nhập email đã đăng ký, chúng tôi sẽ gửi link để bạn đặt mật khẩu mới."
      />
      <ForgotPasswordForm />
    </>
  )
}
