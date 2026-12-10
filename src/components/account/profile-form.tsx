"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { type Path, useForm } from "react-hook-form"
import { toast } from "sonner"
import type { z } from "zod"

import { updateProfileAction } from "@/app/tai-khoan/actions"
import { TextField } from "@/components/auth/text-field"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { profileSchema } from "@/lib/validations/auth"

type FormInput = z.input<typeof profileSchema>
type FormOutput = z.output<typeof profileSchema>

export function ProfileForm({ defaultValues }: { defaultValues: { name: string; phone: string } }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(profileSchema),
    defaultValues,
  })
  const { errors, isDirty } = form.formState

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result = await updateProfileAction(values)
      if (result.ok) {
        toast.success(result.message ?? "Đã lưu.")
        form.reset({ name: values.name, phone: values.phone ?? "" })
        router.refresh() // cập nhật tên trên header
        return
      }
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        form.setError(field as Path<FormInput>, { message })
      }
      toast.error(result.message ?? "Không lưu được thông tin.")
    })
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <FieldGroup className="gap-5">
        <TextField
          id="name"
          label="Họ và tên"
          autoComplete="name"
          registration={form.register("name")}
          error={errors.name}
        />
        <TextField
          id="phone"
          label="Số điện thoại"
          type="tel"
          autoComplete="tel"
          placeholder="0901234567"
          registration={form.register("phone")}
          error={errors.phone}
        />
      </FieldGroup>
      <Button type="submit" size="lg" className="h-11" disabled={isPending || !isDirty}>
        {isPending ? "Đang lưu..." : "Lưu thay đổi"}
      </Button>
    </form>
  )
}
