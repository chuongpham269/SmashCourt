import type { Metadata } from "next"

import { AuthHeading } from "@/components/auth/auth-heading"
import { RegisterForm } from "@/components/auth/register-form"

export const metadata: Metadata = { title: "Đăng ký" }

export default function RegisterPage() {
  return (
    <>
      <AuthHeading
        title="Tạo tài khoản"
        description="Đăng ký miễn phí để đặt sân và theo dõi lịch chơi của bạn."
      />
      <RegisterForm />
    </>
  )
}
