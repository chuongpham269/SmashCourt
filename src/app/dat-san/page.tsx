import type { Metadata } from "next"

import { ComingSoon } from "@/components/coming-soon"

export const metadata: Metadata = { title: "Đặt sân" }

export default function BookingPage() {
  return <ComingSoon title="Đặt sân" step="bước 7" />
}
