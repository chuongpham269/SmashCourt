import type { Metadata } from "next"
import { Suspense } from "react"

import { AdminComingSoon } from "@/components/admin/admin-page-header"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "Nhật ký" }

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Guarded />
    </Suspense>
  )
}

async function Guarded() {
  await requireAdmin("/admin/nhat-ky")
  return <AdminComingSoon title="Nhật ký" step="bước 17" />
}
