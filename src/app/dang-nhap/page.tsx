import type { Metadata } from "next"

import { ComingSoon } from "@/components/coming-soon"

export const metadata: Metadata = { title: "Đăng nhập" }

export default function LoginPage() {
  return <ComingSoon title="Đăng nhập" step="bước 3" />
}
