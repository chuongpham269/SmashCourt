import { formatHours, formatPercent } from "@/lib/report-format"

export type OccupancyRow = {
  key: string
  label: string
  rate: number | null
  bookedHours: number
  availableHours: number
  blockedHours: number
}

/** Thanh ngang tỉ lệ lấp đầy, có số % và giờ đặt / giờ trống ngay cạnh (không cần chú thích). */
export function OccupancyBars({ rows }: { rows: OccupancyRow[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">Không có sân nào trong phạm vi này.</p>
  }
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-3 text-sm">
          <span className="truncate font-medium" title={r.label}>
            {r.label}
          </span>
          <span
            className="relative h-3 overflow-hidden rounded-full bg-muted"
            role="img"
            aria-label={`${r.label}: ${formatPercent(r.rate)}, đã đặt ${formatHours(r.bookedHours)} trên ${formatHours(r.availableHours)}`}
            title={`Đã đặt ${formatHours(r.bookedHours)} / ${formatHours(r.availableHours)} có thể đặt${r.blockedHours ? `, khóa ${formatHours(r.blockedHours)}` : ""}`}
          >
            <span
              className="absolute inset-y-0 left-0 rounded-full bg-primary"
              style={{ width: `${(r.rate ?? 0) * 100}%` }}
            />
          </span>
          <span className="text-right font-semibold tabular-nums">{formatPercent(r.rate)}</span>
        </li>
      ))}
    </ul>
  )
}
