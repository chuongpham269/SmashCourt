import { CalendarCheck2, LandPlot, Lock, RotateCcw, Star } from "lucide-react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"
import { Suspense } from "react"

import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"
import { addDaysToDateKey, toVnDateKey, vnStartOfDay } from "@/lib/time"

export const metadata: Metadata = { title: "Tổng quan" }

export default function AdminOverviewPage() {
  return (
    <>
      <AdminPageHeader title="Tổng quan" description="Tình hình hôm nay và các việc cần xử lý." />
      <Suspense fallback={<div className="h-40 animate-pulse rounded-3xl bg-muted" />}>
        <Overview />
      </Suspense>
    </>
  )
}

async function Overview() {
  await requireAdmin("/admin")
  await io()
  const now = new Date()
  const today = toVnDateKey(now)
  const dayStart = vnStartOfDay(today)
  const dayEnd = vnStartOfDay(addDaysToDateKey(today, 1))

  const [activeCourts, todayBookings, refundPending, upcomingBlocks, hiddenReviews] =
    await Promise.all([
      db.court.count({ where: { isActive: true } }),
      db.booking.count({
        where: { status: "CONFIRMED", startAt: { gte: dayStart, lt: dayEnd } },
      }),
      db.booking.count({ where: { status: "CANCELLED_REFUND_PENDING" } }),
      db.courtBlock.count({ where: { endAt: { gt: now } } }),
      db.review.count({ where: { isHidden: true } }),
    ])

  const cards = [
    { label: "Lượt chơi hôm nay", value: todayBookings, icon: CalendarCheck2, href: "/admin/lich" },
    {
      label: "Đơn chờ hoàn tiền",
      value: refundPending,
      icon: RotateCcw,
      href: "/admin/don-dat",
      urgent: refundPending > 0,
    },
    { label: "Sân đang hoạt động", value: activeCourts, icon: LandPlot, href: "/admin/san" },
    { label: "Lịch khóa sân sắp tới", value: upcomingBlocks, icon: Lock, href: "/admin/khoa-san" },
    { label: "Đánh giá đang ẩn", value: hiddenReviews, icon: Star, href: "/admin/danh-gia" },
  ]

  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map((card) => (
        <li key={card.label}>
          <Link
            href={card.href}
            className="flex items-center gap-4 rounded-3xl border bg-card p-5 transition-colors hover:border-primary/40"
          >
            <span
              className={
                card.urgent
                  ? "grid size-12 place-items-center rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  : "grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"
              }
            >
              <card.icon className="size-6" aria-hidden />
            </span>
            <span>
              <span className="block font-heading text-3xl font-bold tabular-nums">
                {card.value}
              </span>
              <span className="text-sm text-muted-foreground">{card.label}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
