import { Plus } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { CourtRowActions } from "@/components/admin/court-row-actions"
import { SportIcon } from "@/components/sport-icon"
import { Button } from "@/components/ui/button"
import { listAdminCourts } from "@/lib/admin-courts"
import { requireAdmin } from "@/lib/session"
import { sportByCode } from "@/lib/sports"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Sân" }

export default function AdminCourtsPage() {
  return (
    <>
      <AdminPageHeader
        title="Sân"
        description="Sân đã có đơn không xóa được, chỉ ẩn để khách không đặt mới."
        actions={
          <Button asChild>
            <Link href="/admin/san/moi">
              <Plus data-icon="inline-start" /> Thêm sân
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
        <CourtTable />
      </Suspense>
    </>
  )
}

async function CourtTable() {
  await requireAdmin("/admin/san")
  const courts = await listAdminCourts()

  return (
    <div className="overflow-x-auto rounded-3xl border bg-card">
      <table className="w-full min-w-[40rem] text-sm">
        <thead className="border-b text-left text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">Sân</th>
            <th className="px-4 py-3 font-medium">Mặt sân</th>
            <th className="px-4 py-3 font-medium">Trạng thái</th>
            <th className="px-4 py-3 text-right font-medium">Đơn</th>
            <th className="px-4 py-3">
              <span className="sr-only">Thao tác</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {courts.map((court) => {
            const sport = sportByCode(court.sport)
            return (
              <tr key={court.id} className={cn(!court.isActive && "bg-muted/40")}>
                <td className="px-4 py-3">
                  <span className="flex items-center gap-2 font-medium">
                    <SportIcon sport={sport.slug} className={cn("size-4", sport.colorClass)} />
                    {court.name}
                    <span className="text-muted-foreground">· {sport.name}</span>
                  </span>
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {court.surface} · {court.indoor ? "Trong nhà" : "Ngoài trời"}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      court.isActive
                        ? "bg-primary/15 text-primary"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {court.isActive ? "Đang mở" : "Đã ẩn"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{court._count.bookings}</td>
                <td className="px-4 py-3">
                  <CourtRowActions
                    court={{
                      id: court.id,
                      name: court.name,
                      isActive: court.isActive,
                      bookingCount: court._count.bookings,
                    }}
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
