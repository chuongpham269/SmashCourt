"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { type Path, useForm } from "react-hook-form"
import type { z } from "zod"

import { resetPasswordAction } from "@/app/(auth)/actions"
import { FormMessage } from "@/components/auth/form-message"
import { TextField } from "@/components/auth/text-field"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { PASSWORD_MIN_LENGTH, resetPasswordSchema } from "@/lib/validations/auth"

type FormInput = z.input<typeof resetPasswordSchema>
type FormOutput = z.output<typeof resetPasswordSchema>

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<{ text: string; tokenInvalid: boolean } | null>(null)

  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, password: "", confirmPassword: "" },
  })
  const { errors } = form.formState

  const onSubmit = form.handleSubmit((values) => {
    setError(null)
    startTransition(async () => {
      const result = await resetPasswordAction(values)
      if (result.ok) {
        router.replace("/dang-nhap?reset=1")
        return
      }
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        form.setError(field as Path<FormInput>, { message })
      }
      setError({
        text: result.message ?? "Không đặt lại được mật khẩu.",
        tokenInvalid: result.code === "invalid_token",
      })
    })
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {error && (
        <FormMessage type="error">
          <p>{error.text}</p>
          {error.tokenInvalid && (
            <Link href="/quen-mat-khau" className="font-medium text-primary hover:underline">
              Yêu cầu link mới
            </Link>
          )}
        </FormMessage>
      )}
      <input type="hidden" {...form.register("token")} />
      <FieldGroup className="gap-5">
        <TextField
          id="password"
          label="Mật khẩu mới"
          type="password"
          autoComplete="new-password"
          description={`Ít nhất ${PASSWORD_MIN_LENGTH} ký tự, gồm cả chữ và số.`}
          registration={form.register("password")}
          error={errors.password}
        />
        <TextField
          id="confirmPassword"
          label="Nhập lại mật khẩu mới"
          type="password"
          autoComplete="new-password"
          registration={form.register("confirmPassword")}
          error={errors.confirmPassword}
        />
      </FieldGroup>
      <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={isPending}>
        {isPending ? "Đang lưu..." : "Đặt mật khẩu mới"}
      </Button>
    </form>
  )
}
