import { formatVnd } from "@/lib/format"
import { DAY_TYPE_LABEL, DAY_TYPES, type PriceTable } from "@/lib/price-table"
import { formatMinuteOfDay } from "@/lib/time"

/** Bảng giá theo loại ngày và khung giờ. */
export function PriceTableView({ table }: { table: PriceTable }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {DAY_TYPES.map((dayType) => (
        <div key={dayType} className="rounded-2xl border bg-card p-4">
          <h3 className="mb-3 text-sm font-semibold">{DAY_TYPE_LABEL[dayType]}</h3>
          {table[dayType].length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa có giá</p>
          ) : (
            <dl className="space-y-2">
              {table[dayType].map((band) => (
                <div key={band.startMinute} className="flex items-baseline justify-between gap-2">
                  <dt className="text-sm text-muted-foreground tabular-nums">
                    {formatMinuteOfDay(band.startMinute)}–{formatMinuteOfDay(band.endMinute)}
                  </dt>
                  <dd className="font-heading text-lg font-bold">
                    {formatVnd(band.pricePerHour)}
                    <span className="text-xs font-medium text-muted-foreground">/giờ</span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      ))}
    </div>
  )
}
