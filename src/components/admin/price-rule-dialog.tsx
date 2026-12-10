"use client"

import { Loader2, Pencil, Plus } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { savePriceRuleAction } from "@/app/admin/bang-gia/actions"
import { FormRow, invalidProps, selectClass } from "@/components/admin/form-controls"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"

export const DAY_TYPE_LABELS = {
  WEEKDAY: "Ngày thường (T2–T6)",
  WEEKEND: "Cuối tuần (T7, CN)",
  HOLIDAY: "Ngày lễ",
} as const
type DayType = keyof typeof DAY_TYPE_LABELS

/** Các mốc giờ 07:00 … 22:00, bước 30 phút. */
const TIMES = Array.from({ length: 31 }, (_, i) => {
  const m = 420 + i * 30
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`
})

export type PriceRuleValues = {
  dayType: DayType
  start: string
  end: string
  pricePerHour: string
}

export function PriceRuleDialog({
  ruleId,
  sport,
  courtId,
  initial,
  scopeLabel,
}: {
  ruleId: string | null
  sport: string
  courtId: string | null
  initial: PriceRuleValues
  scopeLabel: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isPending, startTransition] = useTransition()
  const set = <K extends keyof PriceRuleValues>(k: K, v: PriceRuleValues[K]) =>
    setValues((s) => ({ ...s, [k]: v }))

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setErrors({})
    startTransition(async () => {
      const result = await savePriceRuleAction(ruleId, { ...values, sport, courtId })
      if (result.ok) {
        toast.success(result.message ?? "Đã lưu.")
        setOpen(false)
        router.refresh()
        return
      }
      setErrors(result.fieldErrors ?? { form: result.message ?? "Không lưu được." })
    })
  }

  const p = ruleId ?? "new"
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isPending) return
        setOpen(next)
        if (next) {
          setValues(initial)
          setErrors({})
        }
      }}
    >
      <DialogTrigger asChild>
        {ruleId ? (
          <Button size="icon-sm" variant="outline" aria-label="Sửa khung giá">
            <Pencil />
          </Button>
        ) : (
          <Button>
            <Plus data-icon="inline-start" /> Thêm khung giá
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{ruleId ? "Sửa khung giá" : "Thêm khung giá"}</DialogTitle>
          <DialogDescription>{scopeLabel}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <FormRow id={`${p}-day`} label="Loại ngày" error={errors.dayType}>
            <select
              id={`${p}-day`}
              value={values.dayType}
              onChange={(e) => set("dayType", e.target.value as DayType)}
              className={selectClass}
            >
              {Object.entries(DAY_TYPE_LABELS).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </FormRow>
          <div className="grid grid-cols-2 gap-4">
            <FormRow id={`${p}-start`} label="Từ" error={errors.start}>
              <select
                id={`${p}-start`}
                value={values.start}
                onChange={(e) => set("start", e.target.value)}
                className={selectClass}
                {...invalidProps(`${p}-start`, errors.start)}
              >
                {TIMES.slice(0, -1).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </FormRow>
            <FormRow id={`${p}-end`} label="Đến" error={errors.end}>
              <select
                id={`${p}-end`}
                value={values.end}
                onChange={(e) => set("end", e.target.value)}
                className={selectClass}
                {...invalidProps(`${p}-end`, errors.end)}
              >
                {TIMES.slice(1).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </FormRow>
          </div>
          <FormRow
            id={`${p}-price`}
            label="Giá mỗi giờ (₫)"
            error={errors.pricePerHour}
            description="Chia hết cho 1.000 ₫."
          >
            <Input
              id={`${p}-price`}
              type="number"
              inputMode="numeric"
              min={1000}
              step={1000}
              value={values.pricePerHour}
              onChange={(e) => set("pricePerHour", e.target.value)}
              {...invalidProps(`${p}-price`, errors.pricePerHour)}
            />
          </FormRow>
          {errors.form && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {errors.form}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
              Lưu
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
