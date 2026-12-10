"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useState, useTransition } from "react"
import { useForm } from "react-hook-form"
import type { z } from "zod"

import { forgotPasswordAction } from "@/app/(auth)/actions"
import { FormMessage } from "@/components/auth/form-message"
import { TextField } from "@/components/auth/text-field"
import { Button } from "@/components/ui/button"
import { forgotPasswordSchema } from "@/lib/validations/auth"

type FormInput = z.input<typeof forgotPasswordSchema>
type FormOutput = z.output<typeof forgotPasswordSchema>

export function ForgotPasswordForm() {
  const [isPending, startTransition] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  })

  const onSubmit = form.handleSubmit((values) => {
    setMessage(null)
    startTransition(async () => {
      const result = await forgotPasswordAction(values)
      if (!result.ok && result.fieldErrors?.email) {
        form.setError("email", { message: result.fieldErrors.email })
      }
      setMessage({ ok: result.ok, text: result.message ?? "" })
    })
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {message?.text && (
        <FormMessage type={message.ok ? "success" : "error"}>{message.text}</FormMessage>
      )}
      <TextField
        id="email"
        label="Email đã đăng ký"
        type="email"
        autoComplete="email"
        registration={form.register("email")}
        error={form.formState.errors.email}
      />
      <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={isPending}>
        {isPending ? "Đang gửi..." : "Gửi link đặt lại mật khẩu"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Nhớ ra mật khẩu rồi?{" "}
        <Link href="/dang-nhap" className="font-medium text-primary hover:underline">
          Đăng nhập
        </Link>
      </p>
    </form>
  )
}
