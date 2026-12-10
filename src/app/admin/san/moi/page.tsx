import { ArrowLeft } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { CourtForm, EMPTY_COURT } from "@/components/admin/court-form"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "Thêm sân" }

export default function NewCourtPage() {
  return (
    <>
      <Link
        href="/admin/san"
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Danh sách sân
      </Link>
      <AdminPageHeader title="Thêm sân" description="Thêm xong bạn có thể tải ảnh cho sân." />
      <Suspense fallback={null}>
        <Guarded />
      </Suspense>
    </>
  )
}

async function Guarded() {
  await requireAdmin("/admin/san/moi")
  return <CourtForm courtId={null} initial={EMPTY_COURT} />
}
