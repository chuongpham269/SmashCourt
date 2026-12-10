import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { AuthHeading, FormSkeleton } from "@/components/auth/auth-heading"
import { FormMessage } from "@/components/auth/form-message"
import { ResetPasswordForm } from "@/components/auth/reset-password-form"
import { peekAuthToken } from "@/lib/auth-tokens"

export const metadata: Metadata = { title: "Đặt lại mật khẩu" }

export default function ResetPasswordPage({ searchParams }: PageProps<"/dat-lai-mat-khau">) {
  return (
    <>
      <AuthHeading title="Mật khẩu mới" description="Đặt mật khẩu mới cho tài khoản của bạn." />
      <Suspense fallback={<FormSkeleton fields={2} />}>
        <ResetPasswordContent searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function ResetPasswordContent({
  searchParams,
}: {
  searchParams: PageProps<"/dat-lai-mat-khau">["searchParams"]
}) {
  const { token } = await searchParams
  const rawToken = typeof token === "string" ? token : ""
  const state = rawToken ? await peekAuthToken(rawToken, "RESET_PASSWORD") : "not_found"

  if (state !== "valid") {
    return (
      <FormMessage type="error">
        <p>
          {state === "expired"
            ? "Link đặt lại mật khẩu đã hết hạn (hiệu lực 1 giờ)."
            : "Link đặt lại mật khẩu không hợp lệ hoặc đã được dùng."}
        </p>
        <Link href="/quen-mat-khau" className="font-medium text-primary hover:underline">
          Yêu cầu link mới
        </Link>
      </FormMessage>
    )
  }

  return <ResetPasswordForm token={rawToken} />
}
