import { Trash2 } from "lucide-react"
import type { Metadata } from "next"
import { io } from "next/cache"
import { Suspense } from "react"

import { deleteHolidayAction } from "@/app/admin/ngay-le/actions"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { ConfirmActionButton } from "@/components/admin/confirm-action-button"
import { HolidayForm, HolidayRow } from "@/components/admin/holiday-form"
import { Button } from "@/components/ui/button"
import { listHolidays } from "@/lib/admin-holidays"
import { requireAdmin } from "@/lib/session"
import { dayOfWeekOfDateKey, toVnDateKey, vnWeekdayName } from "@/lib/time"

export const metadata: Metadata = { title: "Ngày lễ" }

function formatDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split("-")
  return `${vnWeekdayName(dayOfWeekOfDateKey(dateKey))}, ${d}/${m}/${y}`
}

export default function AdminHolidaysPage() {
  return (
    <>
      <AdminPageHeader
        title="Ngày lễ"
        description="Các ngày này tính theo giá ngày lễ (ưu tiên hơn giá cuối tuần). Đơn đã đặt giữ nguyên giá."
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
        <Holidays />
      </Suspense>
    </>
  )
}

async function Holidays() {
  await requireAdmin("/admin/ngay-le")
  await io()
  const today = toVnDateKey(new Date())
  const holidays = await listHolidays()
  const upcoming = holidays.filter((h) => h.dateKey >= today)
  const past = holidays.filter((h) => h.dateKey < today).reverse()

  const list = (items: typeof holidays) => (
    <ul className="divide-y">
      {items.map((h) => (
        <li key={h.id} className="px-5 py-3">
          <HolidayRow holiday={h} label={formatDateKey(h.dateKey)}>
            <ConfirmActionButton
              trigger={
                <Button
                  size="icon-sm"
                  variant="outline"
                  className="text-destructive"
                  aria-label={`Xóa ${h.name}`}
                >
                  <Trash2 />
                </Button>
              }
              title={`Xóa ${h.name}?`}
              description={<p>Ngày {formatDateKey(h.dateKey)} sẽ tính giá như ngày bình thường.</p>}
              confirmLabel="Xóa"
              action={deleteHolidayAction.bind(null, h.id)}
            />
          </HolidayRow>
        </li>
      ))}
    </ul>
  )

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border bg-card p-5">
        <h2 className="mb-3 font-semibold">Thêm ngày lễ</h2>
        <HolidayForm id={null} initial={{ date: "", name: "" }} />
      </section>
      <section className="rounded-3xl border bg-card">
        <h2 className="border-b px-5 py-3 font-semibold">Sắp tới ({upcoming.length})</h2>
        {upcoming.length ? (
          list(upcoming)
        ) : (
          <p className="px-5 py-4 text-sm text-muted-foreground">Chưa có ngày lễ sắp tới.</p>
        )}
      </section>
      {past.length > 0 && (
        <details className="rounded-3xl border bg-card">
          <summary className="cursor-pointer px-5 py-3 font-semibold">
            Đã qua ({past.length})
          </summary>
          <div className="border-t">{list(past)}</div>
        </details>
      )}
    </div>
  )
}
