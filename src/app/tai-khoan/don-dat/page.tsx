import type { Metadata } from "next"
import { Suspense } from "react"

import { ComingSoon } from "@/components/coming-soon"
import { requireUser } from "@/lib/session"

export const metadata: Metadata = { title: "Lịch sử đặt sân" }

export default function BookingHistoryPage() {
  return (
    <Suspense fallback={null}>
      <Guarded />
    </Suspense>
  )
}

async function Guarded() {
  await requireUser("/tai-khoan/don-dat")
  return <ComingSoon title="Lịch sử đặt sân" step="bước 11" />
}
