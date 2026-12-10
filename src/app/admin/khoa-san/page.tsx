import { Unlock } from "lucide-react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"
import { Suspense } from "react"

import { deleteCourtBlockAction } from "@/app/admin/khoa-san/actions"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { ConfirmActionButton } from "@/components/admin/confirm-action-button"
import { CourtBlockForm } from "@/components/admin/court-block-form"
import { Button } from "@/components/ui/button"
import { listAdminCourts } from "@/lib/admin-courts"
import { listCourtBlocks } from "@/lib/admin-blocks"
import { requireAdmin } from "@/lib/session"
import { sportByCode, sports } from "@/lib/sports"
import { formatVnDate, formatVnTime, toVnDateKey } from "@/lib/time"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Khóa sân" }

export default function AdminBlocksPage({ searchParams }: PageProps<"/admin/khoa-san">) {
  return (
    <>
      <AdminPageHeader
        title="Khóa sân"
        description="Trong thời gian khóa, khách không đặt mới được. Đơn đã có không tự bị hủy."
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
        <Blocks searchParams={searchParams} />
      </Suspense>
    </>
  )
}

function formatRange(start: Date, end: Date): string {
  const sameDay = toVnDateKey(start) === toVnDateKey(end)
  return sameDay
    ? `${formatVnDate(start)}, ${formatVnTime(start)}–${formatVnTime(end)}`
    : `${formatVnTime(start)} ${formatVnDate(start)} → ${formatVnTime(end)} ${formatVnDate(end)}`
}

async function Blocks({
  searchParams,
}: {
  searchParams: PageProps<"/admin/khoa-san">["searchParams"]
}) {
  await requireAdmin("/admin/khoa-san")
  const params = await searchParams
  const showPast = params["da-qua"] === "1"
  await io()
  const now = new Date()
  const [courts, blocks] = await Promise.all([listAdminCourts(), listCourtBlocks(now, showPast)])
  const groups = sports.map((s) => ({
    sport: s.name,
    courts: courts
      .filter((c) => c.sport === s.code)
      .map((c) => ({ id: c.id, name: c.name, isActive: c.isActive })),
  }))

  return (
    <div className="space-y-6">
      <CourtBlockForm groups={groups} today={toVnDateKey(now)} />

      <section className="rounded-3xl border bg-card">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3">
          <h2 className="font-semibold">
            {showPast ? "Tất cả lịch khóa" : "Đang và sắp khóa"} ({blocks.length})
          </h2>
          <Link
            href={showPast ? "/admin/khoa-san" : "/admin/khoa-san?da-qua=1"}
            className="text-sm font-medium text-primary hover:underline"
          >
            {showPast ? "Chỉ xem sắp tới" : "Xem cả lịch đã qua"}
          </Link>
        </header>
        {blocks.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">Không có lịch khóa nào.</p>
        ) : (
          <ul className="divide-y">
            {blocks.map((b) => {
              const ongoing = b.startAt <= now && b.endAt > now
              const past = b.endAt <= now
              return (
                <li
                  key={b.id}
                  className={cn(
                    "flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3",
                    past && "opacity-60"
                  )}
                >
                  <span className="w-44 font-medium">
                    {b.court.name} · {sportByCode(b.court.sport).name}
                  </span>
                  <span className="text-sm tabular-nums">{formatRange(b.startAt, b.endAt)}</span>
                  {ongoing && (
                    <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-xs font-semibold text-destructive">
                      Đang khóa
                    </span>
                  )}
                  <span className="flex-1 text-sm text-muted-foreground">
                    {b.reason || "Không ghi lý do"} · {b.createdBy.name}
                  </span>
                  {!past && (
                    <ConfirmActionButton
                      trigger={
                        <Button size="sm" variant="outline">
                          <Unlock data-icon="inline-start" /> Gỡ khóa
                        </Button>
                      }
                      title={`Gỡ khóa ${b.court.name}?`}
                      description={
                        <p>
                          {formatRange(b.startAt, b.endAt)}. Khách sẽ đặt được lại khung giờ này.
                        </p>
                      }
                      confirmLabel="Gỡ khóa"
                      destructive={false}
                      action={deleteCourtBlockAction.bind(null, b.id)}
                    />
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
