import { ArrowRight, Banknote, CalendarCheck2, RotateCcw } from "lucide-react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"
import { Suspense } from "react"

import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { customerOf, getAdminOverview, type OverviewBooking } from "@/lib/admin-overview"
import { formatVnd } from "@/lib/format"
import { requireAdmin } from "@/lib/session"
import { sportByCode } from "@/lib/sports"
import { formatVnDate, formatVnTime, toVnDateKey } from "@/lib/time"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Tổng quan" }

export default function AdminOverviewPage({ searchParams }: PageProps<"/admin">) {
  return (
    <>
      <AdminPageHeader title="Tổng quan" description="Tình hình hôm nay và các việc cần xử lý." />
      <Suspense fallback={<div className="h-80 animate-pulse rounded-3xl bg-muted" />}>
        <Overview searchParams={searchParams} />
      </Suspense>
    </>
  )
}

function BookingList({
  items,
  empty,
  today,
  showCancelled,
  highlight,
}: {
  items: OverviewBooking[]
  empty: string
  today: string
  showCancelled?: boolean
  /** Mã đơn mở từ thông báo: tô nổi để admin thấy ngay. */
  highlight?: string
}) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>
  return (
    <ul className="divide-y">
      {items.map((b) => {
        const customer = customerOf(b)
        const day = toVnDateKey(b.startAt) === today ? "Hôm nay" : formatVnDate(b.startAt)
        return (
          <li
            key={b.code}
            className={cn(
              "flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm",
              b.code === highlight && "-mx-3 rounded-2xl bg-primary/10 px-3"
            )}
          >
            <span className="w-32 shrink-0">
              <span className="block font-semibold tabular-nums">
                {formatVnTime(b.startAt)}–{formatVnTime(b.endAt)}
              </span>
              <span className="text-muted-foreground">{day}</span>
            </span>
            <span className="min-w-40 flex-1">
              <span className="block font-medium">
                {b.court.name} · {sportByCode(b.court.sport).name}
              </span>
              <span className="text-muted-foreground">
                {customer.name}
                {customer.contact && ` · ${customer.contact}`}
              </span>
            </span>
            <span className="text-right">
              <span className="block font-semibold tabular-nums">{formatVnd(b.totalPrice)}</span>
              <span className="font-mono text-xs text-muted-foreground">
                {b.code}
                {showCancelled && b.cancelledAt && ` · hủy ${formatVnDate(b.cancelledAt)}`}
              </span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

async function Overview({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  await requireAdmin("/admin")
  const ma = (await searchParams).ma
  const highlight = typeof ma === "string" ? ma.toUpperCase() : undefined
  await io()
  const now = new Date()
  const today = toVnDateKey(now)
  const data = await getAdminOverview(now)

  const tiles = [
    { label: "Doanh thu hôm nay", value: formatVnd(data.todayRevenue), icon: Banknote },
    { label: "Số đơn hôm nay", value: String(data.todayBookings), icon: CalendarCheck2 },
    {
      label: "Đơn chờ hoàn tiền",
      value: String(data.refundPendingCount),
      icon: RotateCcw,
      urgent: data.refundPendingCount > 0,
    },
  ]

  return (
    <div className="space-y-6">
      <ul className="grid gap-4 sm:grid-cols-3">
        {tiles.map((t) => (
          <li key={t.label} className="flex items-center gap-4 rounded-3xl border bg-card p-5">
            <span
              className={cn(
                "grid size-12 shrink-0 place-items-center rounded-2xl",
                t.urgent
                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  : "bg-primary/10 text-primary"
              )}
            >
              <t.icon className="size-6" aria-hidden />
            </span>
            <span>
              <span className="block font-heading text-2xl font-bold tabular-nums">{t.value}</span>
              <span className="text-sm text-muted-foreground">{t.label}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        Doanh thu và số đơn tính các đơn đã xác nhận có giờ chơi hôm nay.{" "}
        <Link href="/admin/bao-cao" className="font-medium text-primary hover:underline">
          Xem báo cáo chi tiết <ArrowRight className="inline size-3.5" aria-hidden />
        </Link>
      </p>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-3xl border bg-card p-5">
          <h2 className="font-semibold">Đơn sắp diễn ra</h2>
          <BookingList
            items={data.upcoming}
            today={today}
            highlight={highlight}
            empty="Chưa có đơn nào sắp diễn ra."
          />
        </section>
        <section
          className={cn(
            "rounded-3xl border bg-card p-5",
            data.refundPendingCount > 0 && "border-amber-500/40"
          )}
        >
          <h2 className="font-semibold">Đơn chờ hoàn tiền</h2>
          <p className="text-sm text-muted-foreground">
            Khách đã hủy hoặc tiền về sau khi hết hạn giữ chỗ. Hoàn tiền thủ công cho khách theo số
            tiền bên dưới.
          </p>
          <BookingList
            items={data.refundPending}
            today={today}
            showCancelled
            highlight={highlight}
            empty="Không có đơn nào cần hoàn tiền."
          />
          {data.refundPendingCount > data.refundPending.length && (
            <p className="pt-2 text-sm text-muted-foreground">
              Và {data.refundPendingCount - data.refundPending.length} đơn khác.
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
