"use client"

import { Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { selectClass } from "@/components/admin/form-controls"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type Range = { from: string; to: string }

/** Bộ lọc báo cáo trên một hàng: khoảng chọn nhanh, từ ngày, đến ngày, môn. */
export function ReportFilters({
  value,
  presets,
  sports,
}: {
  value: Range & { sportSlug: string | null }
  presets: { label: string; range: Range }[]
  sports: { slug: string; name: string }[]
}) {
  const router = useRouter()
  const [draft, setDraft] = useState(value)
  const [isPending, startTransition] = useTransition()

  const go = (next: Range & { sportSlug: string | null }) => {
    setDraft(next)
    const q = new URLSearchParams({ tu: next.from, den: next.to })
    if (next.sportSlug) q.set("mon", next.sportSlug)
    startTransition(() => router.push(`/admin/bao-cao?${q}`, { scroll: false }))
  }

  return (
    <div className="space-y-3 rounded-3xl border bg-card p-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Chọn nhanh khoảng thời gian">
        {presets.map((p) => {
          const active = p.range.from === value.from && p.range.to === value.to
          return (
            <button
              key={p.label}
              type="button"
              onClick={() => go({ ...draft, ...p.range })}
              aria-pressed={active}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                active ? "border-foreground bg-foreground text-background" : "hover:bg-muted"
              )}
            >
              {p.label}
            </button>
          )
        })}
      </div>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          go(draft)
        }}
      >
        <label className="space-y-1 text-sm font-medium">
          <span className="block">Từ ngày</span>
          <Input
            type="date"
            value={draft.from}
            max={draft.to}
            onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
            className="h-10 w-40"
          />
        </label>
        <label className="space-y-1 text-sm font-medium">
          <span className="block">Đến ngày</span>
          <Input
            type="date"
            value={draft.to}
            min={draft.from}
            onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
            className="h-10 w-40"
          />
        </label>
        <label className="space-y-1 text-sm font-medium">
          <span className="block">Môn</span>
          <select
            value={draft.sportSlug ?? ""}
            onChange={(e) => go({ ...draft, sportSlug: e.target.value || null })}
            className={cn(selectClass, "w-40")}
          >
            <option value="">Tất cả môn</option>
            {sports.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" className="h-10" disabled={isPending}>
          {isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
          Xem báo cáo
        </Button>
      </form>
    </div>
  )
}
