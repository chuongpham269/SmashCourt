import type { Metadata } from "next"
import { Suspense } from "react"

import { AuthHeading, FormSkeleton } from "@/components/auth/auth-heading"
import { LoginForm } from "@/components/auth/login-form"

export const metadata: Metadata = { title: "Đăng nhập" }

export default function LoginPage() {
  return (
    <>
      <AuthHeading title="Đăng nhập" description="Chào mừng bạn quay lại sân!" />
      <Suspense fallback={<FormSkeleton fields={2} />}>
        <LoginForm />
      </Suspense>
    </>
  )
}
