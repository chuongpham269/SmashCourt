"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTransition } from "react"

import { SportIcon } from "@/components/sport-icon"
import { DEFAULT_FILTERS } from "@/lib/availability"
import { CLOSE_MINUTE, OPEN_MINUTE } from "@/lib/booking-rules"
import { type BookingSearchState, bookingSearchUrl } from "@/lib/booking-search-params"
import { formatVnd } from "@/lib/format"
import { type SportSlug, sports } from "@/lib/sports"
import { dayOfWeekOfDateKey, formatMinuteOfDay } from "@/lib/time"
import { cn } from "@/lib/utils"

type State = Omit<BookingSearchState, "sport"> & { sport: SportSlug }

const SHORT_WEEKDAY = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]
const HOURS = Array.from(
  { length: (CLOSE_MINUTE - OPEN_MINUTE) / 60 + 1 },
  (_, i) => OPEN_MINUTE + i * 60
)
const PRICES = Array.from({ length: 10 }, (_, i) => (i + 1) * 50_000)

function dateChipLabel(dateKey: string, index: number) {
  const [, month, day] = dateKey.split("-")
  const top =
    index === 0 ? "Hôm nay" : index === 1 ? "Ngày mai" : SHORT_WEEKDAY[dayOfWeekOfDateKey(dateKey)]
  return { top, bottom: `${day}/${month}` }
}

const selectClass =
  "h-10 rounded-lg border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"

/** Bộ lọc của trang đặt sân. Mọi thay đổi được ghi lên URL. */
export function BookingFilters({
  state,
  dates,
  today,
}: {
  state: State
  dates: string[]
  today: string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const urlWith = (patch: Partial<State>) => {
    const next = { ...state, ...patch }
    // Đổi môn hoặc ngày thì bỏ ô đang chọn (lịch đã khác).
    if (patch.sport || patch.date) Object.assign(next, { start: null, end: null })
    if (patch.sport && patch.sport !== state.sport) next.courtId = null
    return bookingSearchUrl(next, today)
  }

  const go = (patch: Partial<State>) =>
    startTransition(() => router.push(urlWith(patch), { scroll: false }))

  const setFilter = (patch: Partial<State["filters"]>) =>
    go({ filters: { ...state.filters, ...patch } })

  const isFiltered =
    state.filters.fromMinute !== DEFAULT_FILTERS.fromMinute ||
    state.filters.toMinute !== DEFAULT_FILTERS.toMinute ||
    state.filters.priceMin !== null ||
    state.filters.priceMax !== null

  return (
    <div className="space-y-4" aria-busy={isPending}>
      <nav aria-label="Chọn môn" className="flex gap-2 overflow-x-auto pb-1">
        {sports.map((sport) => {
          const active = sport.slug === state.sport
          return (
            <Link
              key={sport.slug}
              href={urlWith({ sport: sport.slug })}
              scroll={false}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card hover:border-primary/40"
              )}
            >
              <SportIcon sport={sport.slug} className="size-4" />
              {sport.name}
            </Link>
          )
        })}
      </nav>

      <nav aria-label="Chọn ngày" className="flex gap-2 overflow-x-auto pb-1">
        {dates.map((dateKey, index) => {
          const active = dateKey === state.date
          const { top, bottom } = dateChipLabel(dateKey, index)
          return (
            <Link
              key={dateKey}
              href={urlWith({ date: dateKey })}
              scroll={false}
              aria-current={active ? "date" : undefined}
              className={cn(
                "flex w-[4.5rem] shrink-0 flex-col items-center rounded-2xl border px-2 py-2 transition-colors",
                active
                  ? "border-foreground bg-foreground text-background"
                  : "bg-card hover:border-primary/40"
              )}
            >
              <span className="text-xs font-medium">{top}</span>
              <span className="font-heading text-lg leading-tight font-bold">{bottom}</span>
            </Link>
          )
        })}
      </nav>

      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs font-medium text-muted-foreground">
          Từ giờ
          <select
            className={selectClass}
            value={state.filters.fromMinute}
            onChange={(e) => setFilter({ fromMinute: Number(e.target.value) })}
          >
            {HOURS.slice(0, -1).map((m) => (
              <option key={m} value={m} disabled={m >= state.filters.toMinute}>
                {formatMinuteOfDay(m)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium text-muted-foreground">
          Đến giờ
          <select
            className={selectClass}
            value={state.filters.toMinute}
            onChange={(e) => setFilter({ toMinute: Number(e.target.value) })}
          >
            {HOURS.slice(1).map((m) => (
              <option key={m} value={m} disabled={m <= state.filters.fromMinute}>
                {formatMinuteOfDay(m)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium text-muted-foreground">
          Giá từ (mỗi giờ)
          <select
            className={selectClass}
            value={state.filters.priceMin ?? ""}
            onChange={(e) =>
              setFilter({ priceMin: e.target.value ? Number(e.target.value) : null })
            }
          >
            <option value="">Không giới hạn</option>
            {PRICES.map((p) => (
              <option key={p} value={p}>
                {formatVnd(p)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium text-muted-foreground">
          Giá đến (mỗi giờ)
          <select
            className={selectClass}
            value={state.filters.priceMax ?? ""}
            onChange={(e) =>
              setFilter({ priceMax: e.target.value ? Number(e.target.value) : null })
            }
          >
            <option value="">Không giới hạn</option>
            {PRICES.map((p) => (
              <option key={p} value={p}>
                {formatVnd(p)}
              </option>
            ))}
          </select>
        </label>
        {isFiltered && (
          <button
            type="button"
            onClick={() => go({ filters: DEFAULT_FILTERS })}
            className="h-10 px-2 text-sm font-medium text-primary hover:underline"
          >
            Bỏ lọc
          </button>
        )}
      </div>
    </div>
  )
}
