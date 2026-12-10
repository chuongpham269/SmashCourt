"use client"

import { Check, Loader2, Pencil, Plus, X } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { saveHolidayAction } from "@/app/admin/ngay-le/actions"
import { invalidProps } from "@/components/admin/form-controls"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

/** Form một dòng: thêm ngày lễ mới, hoặc sửa một ngày lễ (`id` khác null). */
export function HolidayForm({
  id,
  initial,
  onDone,
}: {
  id: string | null
  initial: { date: string; name: string }
  onDone?: () => void
}) {
  const router = useRouter()
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isPending, startTransition] = useTransition()
  const p = id ?? "new-holiday"

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setErrors({})
    startTransition(async () => {
      const result = await saveHolidayAction(id, values)
      if (result.ok) {
        toast.success(result.message ?? "Đã lưu.")
        if (!id) setValues({ date: "", name: "" })
        onDone?.()
        router.refresh()
        return
      }
      setErrors(result.fieldErrors ?? { form: result.message ?? "Không lưu được." })
    })
  }

  const error = errors.date ?? errors.name ?? errors.form
  return (
    <form onSubmit={submit} noValidate className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={`${p}-date`} className="sr-only">
          Ngày
        </label>
        <Input
          id={`${p}-date`}
          type="date"
          value={values.date}
          onChange={(e) => setValues((v) => ({ ...v, date: e.target.value }))}
          className="h-10 w-44"
          {...invalidProps(`${p}`, errors.date)}
        />
        <label htmlFor={`${p}-name`} className="sr-only">
          Tên ngày lễ
        </label>
        <Input
          id={`${p}-name`}
          value={values.name}
          maxLength={80}
          placeholder="Tên ngày lễ, ví dụ Quốc khánh"
          onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
          className="h-10 min-w-48 flex-1"
          {...invalidProps(`${p}`, errors.name)}
        />
        {id ? (
          <>
            <Button type="submit" size="icon-lg" disabled={isPending} aria-label="Lưu">
              {isPending ? <Loader2 className="animate-spin" /> : <Check />}
            </Button>
            <Button
              type="button"
              size="icon-lg"
              variant="outline"
              onClick={onDone}
              disabled={isPending}
              aria-label="Hủy sửa"
            >
              <X />
            </Button>
          </>
        ) : (
          <Button type="submit" className="h-10" disabled={isPending}>
            {isPending ? (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            ) : (
              <Plus data-icon="inline-start" />
            )}
            Thêm
          </Button>
        )}
      </div>
      {error && (
        <p id={`${p}-error`} role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </form>
  )
}

/** Dòng ngày lễ có nút sửa tại chỗ. */
export function HolidayRow({
  holiday,
  label,
  children,
}: {
  holiday: { id: string; dateKey: string; name: string }
  label: string
  children: React.ReactNode
}) {
  const [editing, setEditing] = useState(false)
  if (editing) {
    return (
      <HolidayForm
        id={holiday.id}
        initial={{ date: holiday.dateKey, name: holiday.name }}
        onDone={() => setEditing(false)}
      />
    )
  }
  return (
    <div className="flex items-center gap-3">
      <span className="w-40 shrink-0 text-sm text-muted-foreground tabular-nums">{label}</span>
      <span className="flex-1 font-medium">{holiday.name}</span>
      <Button
        size="icon-sm"
        variant="outline"
        onClick={() => setEditing(true)}
        aria-label={`Sửa ${holiday.name}`}
      >
        <Pencil />
      </Button>
      {children}
    </div>
  )
}
