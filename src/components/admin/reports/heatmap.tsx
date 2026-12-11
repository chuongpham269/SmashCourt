import type { HeatCell } from "@/lib/reports"
import { DOW_LABELS, DOW_ORDER, formatHours, HOURS } from "@/lib/report-format"

/**
 * Heatmap giờ cao điểm: hàng là thứ, cột là giờ. Một màu (màu chính), đậm dần theo số giờ đã đặt;
 * ô trống để màu nền. Số liệu hiện khi rê chuột và đọc được bằng trình đọc màn hình.
 */
export function Heatmap({ cells }: { cells: HeatCell[] }) {
  const value = (dow: number, hour: number) =>
    cells.find((c) => c.dow === dow && c.hour === hour)?.hours ?? 0
  const max = Math.max(0, ...cells.map((c) => c.hours))
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[36rem] border-separate border-spacing-0.5 text-[11px]">
        <caption className="sr-only">Số giờ đã đặt theo thứ trong tuần và giờ trong ngày</caption>
        <thead>
          <tr>
            <th scope="col" className="w-8" />
            {HOURS.map((h) => (
              <th key={h} scope="col" className="font-normal text-muted-foreground">
                {h}h
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {DOW_ORDER.map((dow) => (
            <tr key={dow}>
              <th scope="row" className="pr-1 text-left font-medium text-muted-foreground">
                {DOW_LABELS[dow]}
              </th>
              {HOURS.map((h) => {
                const v = value(dow, h)
                const intensity = max > 0 ? v / max : 0
                return (
                  <td
                    key={h}
                    title={`${DOW_LABELS[dow]} ${h}:00–${h + 1}:00: ${formatHours(v)}`}
                    className="h-7 rounded-[4px] bg-muted p-0 text-center"
                  >
                    <span
                      className="block size-full rounded-[4px] bg-primary"
                      style={{ opacity: v > 0 ? 0.15 + 0.85 * intensity : 0 }}
                    >
                      <span className="sr-only">{formatHours(v)}</span>
                    </span>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex items-center justify-end gap-2 text-[11px] text-muted-foreground">
        Ít
        <span className="flex gap-0.5">
          {[0.15, 0.36, 0.58, 0.79, 1].map((o) => (
            <span key={o} className="size-3 rounded-[3px] bg-primary" style={{ opacity: o }} />
          ))}
        </span>
        Nhiều (tối đa {formatHours(max)})
      </div>
    </div>
  )
}
