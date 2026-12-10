"use client"

import { ArrowRight, X } from "lucide-react"
import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

import { type LiveStatus, useAvailabilityLive } from "@/components/booking/use-availability-live"

import { Button } from "@/components/ui/button"
import {
  type AvailabilityCell,
  type AvailabilityGrid,
  applyFilters,
  checkSelection,
  dragSelection,
  type GridFilters,
  isSelectable,
  nextSelection,
  type Selection,
} from "@/lib/availability"
import { SLOT_MINUTES } from "@/lib/booking-rules"
import { bookingSearchUrl, confirmBookingUrl } from "@/lib/booking-search-params"
import { formatVnd } from "@/lib/format"
import { sportBySlug, type SportSlug } from "@/lib/sports"
import { formatMinuteOfDay } from "@/lib/time"
import { cn } from "@/lib/utils"

type Props = {
  grid: AvailabilityGrid
  sport: SportSlug
  filters: GridFilters
  today: string
  dateLabel: string
  /** Sân được chọn sẵn (từ trang chi tiết sân hoặc link quay lại sau đăng nhập). */
  initialCourtId: string | null
  initialStart: number | null
  initialEnd: number | null
}

const STATE_LABEL: Record<AvailabilityCell["state"], string> = {
  free: "trống",
  booked: "đã đặt",
  blocked: "tạm khóa",
}

function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return [h ? `${h} giờ` : "", m ? `${m} phút` : ""].filter(Boolean).join(" ")
}

export function AvailabilityBoard(props: Props) {
  const { sport, filters, today, dateLabel } = props
  const grid = useMemo(() => applyFilters(props.grid, filters), [props.grid, filters])
  const visibleSlots = grid.slotStarts.filter(
    (m) => m >= filters.fromMinute && m + SLOT_MINUTES <= filters.toMinute
  )

  const [selection, setSelection] = useState<Selection | null>(() => {
    const { initialCourtId: courtId, initialStart: start, initialEnd: end } = props
    if (!courtId || start === null || end === null) return null
    const initial = { courtId, start, end }
    return checkSelection(grid, initial).ok ? initial : null
  })
  // Lịch thời gian thực: có người đặt/hủy/khóa sân thì dữ liệu lưới được tải lại.
  const live = useAvailabilityLive(sportBySlug(sport)!.code, props.grid.date)

  // Dữ liệu lưới mới về mà ô đang chọn không còn đặt được: bỏ chọn và báo khách.
  // (Cập nhật state ngay khi render theo mẫu "lưu giá trị trước", không dùng effect.)
  const [prevGrid, setPrevGrid] = useState(grid)
  const [lostCount, setLostCount] = useState(0)
  if (grid !== prevGrid) {
    setPrevGrid(grid)
    if (selection && !checkSelection(grid, selection).ok) {
      setSelection(null)
      setLostCount((n) => n + 1)
    }
  }
  useEffect(() => {
    if (lostCount > 0) {
      toast.warning("Khung giờ bạn chọn vừa có người đặt hoặc không còn đặt được.", {
        description: "Vui lòng chọn giờ khác trên lưới.",
      })
    }
  }, [lostCount])

  const check = selection ? checkSelection(grid, selection) : null
  const selectedCourt = selection ? grid.courts.find((c) => c.id === selection.courtId) : null

  // Ghi lựa chọn lên URL (không tải lại trang) để tải lại hay chia sẻ link vẫn giữ nguyên.
  useEffect(() => {
    const url = bookingSearchUrl(
      {
        sport,
        date: grid.date,
        filters,
        courtId: selection?.courtId ?? props.initialCourtId,
        start: selection?.start ?? null,
        end: selection?.end ?? null,
      },
      today
    )
    if (url !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(null, "", url)
    }
  }, [selection, sport, grid.date, filters, today, props.initialCourtId])

  // Kéo chuột để chọn nhiều ô (chỉ với chuột; trên cảm ứng thì bấm từng ô).
  const drag = useRef<{ courtId: string; anchor: number } | null>(null)
  const lastPointer = useRef<string>("")
  useEffect(() => {
    const stop = () => (drag.current = null)
    window.addEventListener("pointerup", stop)
    return () => window.removeEventListener("pointerup", stop)
  }, [])

  const onPointerDown = (e: React.PointerEvent, courtId: string, cell: AvailabilityCell) => {
    lastPointer.current = e.pointerType
    if (e.pointerType !== "mouse" || e.button !== 0 || !isSelectable(cell)) return
    e.preventDefault()
    drag.current = { courtId, anchor: cell.start }
    setSelection((current) => nextSelection(grid, current, courtId, cell.start))
  }

  const onPointerEnter = (courtId: string, cell: AvailabilityCell) => {
    const d = drag.current
    if (!d || d.courtId !== courtId || cell.start === d.anchor) return
    const next = dragSelection(grid, courtId, d.anchor, cell.start)
    if (next) setSelection(next)
  }

  const onClick = (courtId: string, cell: AvailabilityCell) => {
    // Chuột đã xử lý ở pointerdown; click ở đây là cảm ứng hoặc bàn phím.
    if (lastPointer.current === "mouse") {
      lastPointer.current = ""
      return
    }
    setSelection((current) => nextSelection(grid, current, courtId, cell.start))
  }

  if (grid.courts.length === 0) {
    return (
      <p className="rounded-3xl border border-dashed p-10 text-center text-muted-foreground">
        Môn này hiện chưa có sân nào hoạt động.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Legend />
        <LiveBadge status={live} />
      </div>

      <div className="overflow-x-auto rounded-3xl border bg-card select-none">
        <table className="border-separate border-spacing-1 text-xs" role="grid">
          <caption className="sr-only">
            Lịch trống ngày {dateLabel}. Hàng là sân, cột là khung 30 phút.
          </caption>
          <thead>
            <tr>
              <th className="sticky left-0 z-20 bg-card" scope="col">
                <span className="sr-only">Sân</span>
              </th>
              {visibleSlots.map((m) => (
                <th
                  key={m}
                  scope="col"
                  className="h-6 min-w-10 text-left align-bottom font-medium text-muted-foreground"
                >
                  {m % 60 === 0 ? formatMinuteOfDay(m) : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.courts.map((court) => {
              const highlighted = court.id === props.initialCourtId
              return (
                <tr key={court.id}>
                  <th
                    scope="row"
                    className={cn(
                      "sticky left-0 z-10 bg-card pr-2 pl-3 text-left text-sm font-semibold whitespace-nowrap",
                      highlighted && "text-primary"
                    )}
                  >
                    {court.name}
                  </th>
                  {court.cells
                    .filter((cell) => visibleSlots.includes(cell.start))
                    .map((cell) => {
                      const selected =
                        selection?.courtId === court.id &&
                        cell.start >= selection.start &&
                        cell.start < selection.end
                      const selectable = isSelectable(cell)
                      const time = `${formatMinuteOfDay(cell.start)}–${formatMinuteOfDay(cell.start + SLOT_MINUTES)}`
                      const price =
                        cell.pricePerHour !== null ? `, ${formatVnd(cell.pricePerHour)}/giờ` : ""
                      const status = cell.tooSoon
                        ? "đã qua giờ đặt"
                        : cell.filteredOut && cell.state === "free"
                          ? "ngoài bộ lọc"
                          : STATE_LABEL[cell.state]
                      return (
                        <td key={cell.start} className="p-0">
                          <button
                            type="button"
                            disabled={!selectable && !selected}
                            aria-pressed={selected}
                            aria-label={`${court.name}, ${time}, ${status}${price}`}
                            title={`${time} · ${status}${price}`}
                            onPointerDown={(e) => onPointerDown(e, court.id, cell)}
                            onPointerEnter={() => onPointerEnter(court.id, cell)}
                            onClick={() => onClick(court.id, cell)}
                            className={cn(
                              "block h-10 w-10 rounded-md transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/60 sm:w-11",
                              cell.state === "free" && "border border-primary/25 bg-primary/8",
                              cell.state === "free" && !selected && "enabled:hover:bg-primary/25",
                              cell.state === "booked" &&
                                "bg-muted-foreground/25 bg-[repeating-linear-gradient(135deg,transparent_0_4px,rgb(0_0_0/0.08)_4px_8px)]",
                              cell.state === "blocked" &&
                                "bg-destructive/15 bg-[repeating-linear-gradient(45deg,transparent_0_3px,var(--color-destructive)_3px_4px)] opacity-60",
                              (cell.tooSoon || cell.filteredOut) && !selected && "opacity-30",
                              selected &&
                                "border-highlight bg-highlight shadow-[0_0_12px] shadow-highlight/50"
                            )}
                          />
                        </td>
                      )
                    })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <p className="text-sm text-muted-foreground">
        Bấm vào ô trống để chọn giờ bắt đầu, bấm thêm ô trên cùng sân để kéo dài (tối đa 2 giờ).
        Trên máy tính có thể kéo chuột qua nhiều ô.
      </p>

      <div className="sticky bottom-3 z-30">
        <div
          className={cn(
            "flex flex-col gap-3 rounded-3xl border bg-card/95 p-4 shadow-xl backdrop-blur sm:flex-row sm:items-center sm:justify-between",
            !selection && "text-muted-foreground"
          )}
          aria-live="polite"
        >
          {selection && selectedCourt && check?.ok ? (
            <>
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => setSelection(null)}
                  className="mt-1 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Bỏ chọn"
                >
                  <X className="size-4" />
                </button>
                <div>
                  <p className="font-semibold">
                    {selectedCourt.name} · {dateLabel}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {formatMinuteOfDay(selection.start)}–{formatMinuteOfDay(selection.end)} (
                    {formatDuration(selection.end - selection.start)})
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <p className="font-heading text-3xl font-bold">{formatVnd(check.total)}</p>
                <Button
                  asChild
                  size="lg"
                  className="h-12 bg-highlight px-6 text-base font-semibold text-highlight-foreground hover:bg-highlight/85"
                >
                  <Link
                    href={confirmBookingUrl({
                      courtId: selection.courtId,
                      date: grid.date,
                      start: selection.start,
                      end: selection.end,
                    })}
                  >
                    Tiếp tục <ArrowRight data-icon="inline-end" />
                  </Link>
                </Button>
              </div>
            </>
          ) : (
            <p className="text-sm">Chưa chọn giờ. Bấm vào một ô trống trên lưới để bắt đầu.</p>
          )}
        </div>
      </div>
    </div>
  )
}

const LIVE_LABEL: Record<LiveStatus, string> = {
  off: "",
  connecting: "Đang kết nối…",
  live: "Cập nhật trực tiếp",
  error: "Mất kết nối, đang thử lại",
}

/** Trạng thái kết nối thời gian thực. Chưa cấu hình Supabase thì không hiện gì. */
function LiveBadge({ status }: { status: LiveStatus }) {
  if (status === "off") return null
  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
      title="Lịch tự cập nhật khi có người đặt hoặc hủy sân"
    >
      <span
        aria-hidden
        className={cn(
          "size-2 rounded-full",
          status === "live" && "animate-pulse bg-primary",
          status === "connecting" && "bg-amber-500",
          status === "error" && "bg-destructive"
        )}
      />
      {LIVE_LABEL[status]}
    </span>
  )
}

function Legend() {
  const items = [
    { label: "Trống", className: "border border-primary/25 bg-primary/8" },
    { label: "Đang chọn", className: "bg-highlight" },
    {
      label: "Đã đặt / đang giữ",
      className:
        "bg-muted-foreground/25 bg-[repeating-linear-gradient(135deg,transparent_0_4px,rgb(0_0_0/0.08)_4px_8px)]",
    },
    {
      label: "Tạm khóa",
      className:
        "bg-destructive/15 bg-[repeating-linear-gradient(45deg,transparent_0_3px,var(--color-destructive)_3px_4px)] opacity-60",
    },
    {
      label: "Đã qua / ngoài bộ lọc",
      className: "border border-primary/25 bg-primary/8 opacity-30",
    },
  ]
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span className={cn("inline-block size-4 rounded", item.className)} aria-hidden />
          {item.label}
        </li>
      ))}
    </ul>
  )
}
