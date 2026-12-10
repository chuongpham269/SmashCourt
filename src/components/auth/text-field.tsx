"use client"

import type { FieldError as RhfFieldError, UseFormRegisterReturn } from "react-hook-form"

import { PasswordInput } from "@/components/auth/password-input"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

type TextFieldProps = {
  id: string
  label: string
  registration: UseFormRegisterReturn
  error?: RhfFieldError
  type?: "text" | "email" | "tel" | "password"
  description?: string
} & Omit<React.ComponentProps<"input">, "id" | "type">

/** Một ô nhập liệu gồm nhãn, input, mô tả và lỗi; nối sẵn với react-hook-form. */
export function TextField({
  id,
  label,
  registration,
  error,
  type = "text",
  description,
  ...inputProps
}: TextFieldProps) {
  const InputComponent = type === "password" ? PasswordInput : Input
  const describedBy = [description ? `${id}-description` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ")

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <InputComponent
        id={id}
        type={type === "password" ? undefined : type}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className="h-11"
        {...inputProps}
        {...registration}
      />
      {description && !error && (
        <FieldDescription id={`${id}-description`}>{description}</FieldDescription>
      )}
      {error?.message && <FieldError id={`${id}-error`}>{error.message}</FieldError>}
    </Field>
  )
}
