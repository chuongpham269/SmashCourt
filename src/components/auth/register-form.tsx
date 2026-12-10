"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { MailCheck } from "lucide-react"
import Link from "next/link"
import { useState, useTransition } from "react"
import { type Path, useForm } from "react-hook-form"
import type { z } from "zod"

import { registerAction } from "@/app/(auth)/actions"
import { FormMessage } from "@/components/auth/form-message"
import { TextField } from "@/components/auth/text-field"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { PASSWORD_MIN_LENGTH, registerSchema } from "@/lib/validations/auth"

type FormInput = z.input<typeof registerSchema>
type FormOutput = z.output<typeof registerSchema>

export function RegisterForm() {
  const [isPending, startTransition] = useTransition()
  const [formError, setFormError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", phone: "", password: "", confirmPassword: "" },
  })
  const { errors } = form.formState

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    startTransition(async () => {
      const result = await registerAction(values)
      if (result.ok) {
        setSuccessMessage(result.message ?? "Đăng ký thành công.")
        return
      }
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        form.setError(field as Path<FormInput>, { message })
      }
      setFormError(result.message ?? "Đăng ký không thành công, vui lòng thử lại.")
    })
  })

  if (successMessage) {
    return (
      <div className="space-y-6 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-accent text-accent-foreground">
          <MailCheck className="size-8" />
        </span>
        <h2 className="text-3xl font-bold uppercase italic">Kiểm tra email</h2>
        <p className="text-muted-foreground">{successMessage}</p>
        <p className="text-sm text-muted-foreground">
          Không thấy email? Hãy xem mục Spam, hoặc{" "}
          <Link href="/dang-nhap" className="font-medium text-primary hover:underline">
            đăng nhập
          </Link>{" "}
          để gửi lại.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {formError && <FormMessage type="error">{formError}</FormMessage>}
      <FieldGroup className="gap-5">
        <TextField
          id="name"
          label="Họ và tên"
          autoComplete="name"
          registration={form.register("name")}
          error={errors.name}
        />
        <TextField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          registration={form.register("email")}
          error={errors.email}
        />
        <TextField
          id="phone"
          label="Số điện thoại (không bắt buộc)"
          type="tel"
          autoComplete="tel"
          placeholder="0901234567"
          registration={form.register("phone")}
          error={errors.phone}
        />
        <TextField
          id="password"
          label="Mật khẩu"
          type="password"
          autoComplete="new-password"
          description={`Ít nhất ${PASSWORD_MIN_LENGTH} ký tự, gồm cả chữ và số.`}
          registration={form.register("password")}
          error={errors.password}
        />
        <TextField
          id="confirmPassword"
          label="Nhập lại mật khẩu"
          type="password"
          autoComplete="new-password"
          registration={form.register("confirmPassword")}
          error={errors.confirmPassword}
        />
      </FieldGroup>
      <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={isPending}>
        {isPending ? "Đang tạo tài khoản..." : "Đăng ký"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Đã có tài khoản?{" "}
        <Link href="/dang-nhap" className="font-medium text-primary hover:underline">
          Đăng nhập
        </Link>
      </p>
    </form>
  )
}
