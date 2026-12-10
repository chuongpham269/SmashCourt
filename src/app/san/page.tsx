import type { Metadata } from "next"

import { ComingSoon } from "@/components/coming-soon"

export const metadata: Metadata = { title: "Danh sách sân" }

export default function CourtsPage() {
  return <ComingSoon title="Danh sách sân" step="bước 5" />
}
