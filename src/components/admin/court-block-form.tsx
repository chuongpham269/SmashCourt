"use client"

import { AlertTriangle, Loader2, Lock } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { type ConflictView, createCourtBlockAction } from "@/app/admin/khoa-san/actions"
import { FormRow, invalidProps, selectClass } from "@/components/admin/form-controls"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

const TIMES = Array.from({ length: 31 }, (_, i) => {
  const m = 420 + i * 30
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`
})

const fmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
})
const fmtTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
})

type CourtGroup = { sport: string; courts: { id: string; name: string; isActive: boolean }[] }

export function CourtBlockForm({ groups, today }: { groups: CourtGroup[]; today: string }) {
  const router = useRouter()
  const [values, setValues] = useState({
    courtIds: [] as string[],
    startDate: today,
    startTime: "07:00",
    endDate: today,
    endTime: "22:00",
    reason: "",
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [conflicts, setConflicts] = useState<ConflictView[] | null>(null)
  const [isPending, startTransition] = useTransition()

  const update = (patch: Partial<typeof values>) => {
    setValues((v) => ({ ...v, ...patch }))
    setConflicts(null) // đổi dữ liệu thì phải kiểm tra lại
  }
  const toggleCourt = (id: string, checked: boolean) =>
    update({
      courtIds: checked ? [...values.courtIds, id] : values.courtIds.filter((x) => x !== id),
    })
  const toggleGroup = (ids: string[], checked: boolean) =>
    update({
      courtIds: checked
        ? [...new Set([...values.courtIds, ...ids])]
        : values.courtIds.filter((x) => !ids.includes(x)),
    })

  const send = (confirmConflicts: boolean) => {
    setErrors({})
    startTransition(async () => {
      const result = await createCourtBlockAction({ ...values, confirmConflicts })
      if (result.ok) {
        toast.success(result.message ?? "Đã khóa sân.")
        setConflicts(null)
        setValues((v) => ({ ...v, courtIds: [], reason: "" }))
        router.refresh()
        return
      }
      if (result.code === "conflicts") {
        setConflicts(result.conflicts ?? [])
        return
      }
      setErrors(result.fieldErrors ?? { form: result.message ?? "Không khóa được." })
    })
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        send(false)
      }}
      noValidate
      className="space-y-5 rounded-3xl border bg-card p-6"
    >
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Sân cần khóa</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          {groups.map((g) => {
            const ids = g.courts.map((c) => c.id)
            const all = ids.length > 0 && ids.every((id) => values.courtIds.includes(id))
            return (
              <div key={g.sport} className="space-y-1.5 rounded-2xl border p-3">
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={all}
                    onChange={(e) => toggleGroup(ids, e.target.checked)}
                    className="size-4 accent-primary"
                  />
                  {g.sport} (tất cả)
                </label>
                {g.courts.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 pl-6 text-sm">
                    <input
                      type="checkbox"
                      checked={values.courtIds.includes(c.id)}
                      onChange={(e) => toggleCourt(c.id, e.target.checked)}
                      className="size-4 accent-primary"
                    />
                    {c.name}
                    {!c.isActive && <span className="text-xs text-muted-foreground">(đã ẩn)</span>}
                  </label>
                ))}
              </div>
            )
          })}
        </div>
        {errors.courtIds && (
          <p role="alert" className="mt-1 text-xs font-medium text-destructive">
            {errors.courtIds}
          </p>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid grid-cols-[1fr_7rem] gap-2">
          <FormRow id="block-start-date" label="Từ ngày" error={errors.startDate}>
            <Input
              id="block-start-date"
              type="date"
              min={today}
              value={values.startDate}
              onChange={(e) =>
                update({
                  startDate: e.target.value,
                  endDate: values.endDate < e.target.value ? e.target.value : values.endDate,
                })
              }
              className="h-10"
              {...invalidProps("block-start-date", errors.startDate)}
            />
          </FormRow>
          <FormRow id="block-start-time" label="Giờ" error={errors.startTime}>
            <select
              id="block-start-time"
              value={values.startTime}
              onChange={(e) => update({ startTime: e.target.value })}
              className={selectClass}
            >
              {TIMES.slice(0, -1).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </FormRow>
        </div>
        <div className="grid grid-cols-[1fr_7rem] gap-2">
          <FormRow id="block-end-date" label="Đến ngày" error={errors.endDate}>
            <Input
              id="block-end-date"
              type="date"
              min={values.startDate}
              value={values.endDate}
              onChange={(e) => update({ endDate: e.target.value })}
              className="h-10"
              {...invalidProps("block-end-date", errors.endDate)}
            />
          </FormRow>
          <FormRow id="block-end-time" label="Giờ" error={errors.endTime}>
            <select
              id="block-end-time"
              value={values.endTime}
              onChange={(e) => update({ endTime: e.target.value })}
              className={selectClass}
              {...invalidProps("block-end-time", errors.endTime)}
            >
              {TIMES.slice(1).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </FormRow>
        </div>
      </div>

      <FormRow id="block-reason" label="Lý do" error={errors.reason}>
        <Input
          id="block-reason"
          value={values.reason}
          maxLength={200}
          placeholder="Bảo trì mặt sân, giải đấu nội bộ..."
          onChange={(e) => update({ reason: e.target.value })}
          className="h-10"
        />
      </FormRow>

      {errors.form && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {errors.form}
        </p>
      )}

      {conflicts && (
        <div
          role="alert"
          className="space-y-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm"
        >
          <p className="flex items-start gap-2 font-semibold text-amber-800 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            Khoảng khóa trùng {conflicts.length} đơn còn hiệu lực. Nếu vẫn khóa, các đơn này giữ
            nguyên; hãy liên hệ khách để đổi giờ hoặc hủy và hoàn tiền.
          </p>
          <ul className="divide-y rounded-xl border bg-background">
            {conflicts.map((c) => (
              <li key={c.code} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2">
                <span className="font-mono font-semibold">{c.code}</span>
                <span>{c.courtName}</span>
                <span className="tabular-nums">
                  {fmt.format(new Date(c.startAt))}–{fmtTime.format(new Date(c.endAt))}
                </span>
                <span>
                  {c.customerName}
                  {c.customerPhone && ` · ${c.customerPhone}`}
                </span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {c.status === "CONFIRMED" ? "Đã xác nhận" : "Chờ thanh toán"}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setConflicts(null)}>
              Đổi lại thời gian
            </Button>
            <Button
              type="button"
              onClick={() => send(true)}
              disabled={isPending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
              Vẫn khóa sân
            </Button>
          </div>
        </div>
      )}

      {!conflicts && (
        <div className="flex justify-end">
          <Button type="submit" size="lg" className="h-11 px-6" disabled={isPending}>
            {isPending ? (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            ) : (
              <Lock data-icon="inline-start" />
            )}
            Khóa sân
          </Button>
        </div>
      )}
    </form>
  )
}
