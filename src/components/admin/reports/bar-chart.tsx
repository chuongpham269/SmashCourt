import { compactVnd, niceMax } from "@/lib/report-format"
import { cn } from "@/lib/utils"

export type Bar = { key: string; label: string; value: number; tooltip: string }

/**
 * Biểu đồ cột một chuỗi (doanh thu). Cột bo tròn đầu, lưới mờ, nhãn trục rút gọn.
 * Rê chuột (hoặc focus bàn phím) vào cột để xem số liệu; bảng số liệu đầy đủ nằm bên dưới.
 */
export function BarChart({
  bars,
  title,
  labelEvery = 1,
}: {
  bars: Bar[]
  title: string
  /** Hiện nhãn trục x mỗi n cột (nhiều ngày thì thưa bớt). */
  labelEvery?: number
}) {
  const max = niceMax(Math.max(0, ...bars.map((b) => b.value)))
  const ticks = [1, 0.75, 0.5, 0.25, 0]
  return (
    <figure className="space-y-2" aria-label={title}>
      <div className="flex h-56 gap-2">
        <div className="flex w-10 shrink-0 flex-col justify-between text-right text-[11px] text-muted-foreground tabular-nums">
          {ticks.map((t) => (
            <span key={t} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
              {compactVnd(max * t)}
            </span>
          ))}
        </div>
        <div className="relative flex-1">
          {ticks.map((t) => (
            <div
              key={t}
              className={cn(
                "absolute inset-x-0 border-t",
                t === 0 ? "border-foreground/30" : "border-dashed border-border"
              )}
              style={{ bottom: `${t * 100}%` }}
            />
          ))}
          <ul className="absolute inset-0 flex items-end gap-0.5">
            {bars.map((b) => (
              <li
                key={b.key}
                className="group relative flex h-full flex-1 items-end justify-center"
              >
                <div
                  tabIndex={0}
                  role="img"
                  aria-label={b.tooltip}
                  className="peer h-full w-full max-w-10 cursor-default rounded-t-[4px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  style={{ height: `${Math.max(b.value > 0 ? 1 : 0, (b.value / max) * 100)}%` }}
                >
                  <div className="size-full rounded-t-[4px] bg-primary transition-opacity group-hover:opacity-80" />
                </div>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-lg bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background shadow group-hover:block peer-focus-visible:block"
                >
                  {b.tooltip}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="ml-12 flex gap-0.5 text-[11px] text-muted-foreground">
        {bars.map((b, i) => (
          <span key={b.key} className="flex-1 overflow-visible text-center whitespace-nowrap">
            {i % labelEvery === 0 ? b.label : ""}
          </span>
        ))}
      </div>
    </figure>
  )
}
