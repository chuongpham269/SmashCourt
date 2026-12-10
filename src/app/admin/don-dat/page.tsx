import type { Metadata } from "next"
import { Suspense } from "react"

import { AdminComingSoon } from "@/components/admin/admin-page-header"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "Đơn đặt" }

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Guarded />
    </Suspense>
  )
}

async function Guarded() {
  await requireAdmin("/admin/don-dat")
  return <AdminComingSoon title="Đơn đặt" step="bước 15" />
}
