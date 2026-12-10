"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useState, useTransition } from "react"
import { type Path, useForm } from "react-hook-form"
import type { z } from "zod"

import { loginAction, resendVerificationAction } from "@/app/(auth)/actions"
import { FormMessage } from "@/components/auth/form-message"
import { TextField } from "@/components/auth/text-field"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { loginSchema } from "@/lib/validations/auth"

type FormInput = z.input<typeof loginSchema>
type FormOutput = z.output<typeof loginSchema>

/** Form đăng nhập. Dùng useSearchParams nên phải đặt trong <Suspense>. */
export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const callbackUrl = searchParams.get("callbackUrl") ?? undefined
  const notice =
    searchParams.get("reset") === "1"
      ? "Đặt lại mật khẩu thành công. Hãy đăng nhập bằng mật khẩu mới."
      : null

  const [isPending, startTransition] = useTransition()
  const [isResending, startResend] = useTransition()
  const [error, setError] = useState<{ message: string; unverified: boolean } | null>(null)
  const [resendMessage, setResendMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  })
  const { errors } = form.formState

  const onSubmit = form.handleSubmit((values) => {
    setError(null)
    setResendMessage(null)
    startTransition(async () => {
      const result = await loginAction(values, callbackUrl)
      if (result.ok) {
        router.replace(result.data?.redirectTo ?? "/")
        router.refresh()
        return
      }
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        form.setError(field as Path<FormInput>, { message })
      }
      setError({
        message: result.message ?? "Đăng nhập không thành công.",
        unverified: result.code === "email_not_verified",
      })
    })
  })

  const resend = () => {
    startResend(async () => {
      const result = await resendVerificationAction({ email: form.getValues("email") })
      setResendMessage({ ok: result.ok, text: result.message ?? "" })
    })
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {notice && !error && <FormMessage type="success">{notice}</FormMessage>}
      {error && (
        <FormMessage type="error">
          <p>{error.message}</p>
          {error.unverified && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resend}
              disabled={isResending}
            >
              {isResending ? "Đang gửi..." : "Gửi lại email xác nhận"}
            </Button>
          )}
          {resendMessage && (
            <p className={resendMessage.ok ? "text-primary" : "text-destructive"}>
              {resendMessage.text}
            </p>
          )}
        </FormMessage>
      )}
      <FieldGroup className="gap-5">
        <TextField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          registration={form.register("email")}
          error={errors.email}
        />
        <div className="space-y-2">
          <TextField
            id="password"
            label="Mật khẩu"
            type="password"
            autoComplete="current-password"
            registration={form.register("password")}
            error={errors.password}
          />
          <div className="text-right">
            <Link
              href="/quen-mat-khau"
              className="text-sm font-medium text-primary hover:underline"
            >
              Quên mật khẩu?
            </Link>
          </div>
        </div>
      </FieldGroup>
      <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={isPending}>
        {isPending ? "Đang đăng nhập..." : "Đăng nhập"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Chưa có tài khoản?{" "}
        <Link href="/dang-ky" className="font-medium text-primary hover:underline">
          Đăng ký ngay
        </Link>
      </p>
    </form>
  )
}
