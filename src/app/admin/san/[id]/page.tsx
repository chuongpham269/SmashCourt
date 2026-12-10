import { ArrowLeft, ExternalLink } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { CourtForm } from "@/components/admin/court-form"
import { CourtImages } from "@/components/admin/court-images"
import { Button } from "@/components/ui/button"
import { getAdminCourt } from "@/lib/admin-courts"
import { isCourtId } from "@/lib/courts"
import { requireAdmin } from "@/lib/session"
import { sportByCode } from "@/lib/sports"

export const metadata: Metadata = { title: "Sửa sân" }

export default function EditCourtPage({ params }: PageProps<"/admin/san/[id]">) {
  return (
    <>
      <Link
        href="/admin/san"
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Danh sách sân
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
        <EditCourt params={params} />
      </Suspense>
    </>
  )
}

async function EditCourt({ params }: { params: PageProps<"/admin/san/[id]">["params"] }) {
  const { id } = await params
  await requireAdmin(`/admin/san/${id}`)
  const court = isCourtId(id) ? await getAdminCourt(id) : null
  if (!court) notFound()

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={`${court.name} · ${sportByCode(court.sport).name}`}
        description={`${court._count.bookings} đơn đặt`}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/admin/bang-gia?mon=${sportByCode(court.sport).slug}&san=${court.id}`}>
                Giá riêng của sân
              </Link>
            </Button>
            {court.isActive && (
              <Button asChild variant="outline">
                <Link href={`/san/${court.id}`} target="_blank">
                  Xem trang sân <ExternalLink data-icon="inline-end" />
                </Link>
              </Button>
            )}
          </>
        }
      />
      <CourtImages courtId={court.id} images={court.images} />
      <CourtForm
        courtId={court.id}
        sportLocked={court._count.bookings > 0}
        initial={{
          name: court.name,
          sport: court.sport,
          surface: court.surface,
          indoor: court.indoor,
          description: court.description,
          amenities: court.amenities.join("\n"),
          sortOrder: String(court.sortOrder),
          isActive: court.isActive,
        }}
      />
    </div>
  )
}
