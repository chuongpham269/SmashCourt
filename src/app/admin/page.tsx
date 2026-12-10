import type { Metadata } from "next"
import { Suspense } from "react"

import { ComingSoon } from "@/components/coming-soon"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = { title: "Quản trị" }

export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <Guarded />
    </Suspense>
  )
}

async function Guarded() {
  await requireAdmin()
  return <ComingSoon title="Trang quản trị" step="bước 14" />
}
