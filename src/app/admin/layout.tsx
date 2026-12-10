// Khu vực quản trị. Proxy đã chặn người chưa đăng nhập; quyền admin được kiểm tra lại ở từng
// trang (requireAdmin) và từng server action (requireAdminAction), không chỉ ở layout.
import type { Metadata } from "next"
import { Suspense } from "react"

import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { requireAdmin } from "@/lib/session"

export const metadata: Metadata = {
  title: { template: "%s | Quản trị SmashCourt", default: "Quản trị" },
  robots: { index: false, follow: false },
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="mx-auto grid w-full max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[13rem_1fr] lg:gap-10 lg:py-10">
      <Suspense fallback={<div className="h-10 lg:h-96" />}>
        <AdminOnly>
          <AdminSidebar />
        </AdminOnly>
      </Suspense>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

/** Chỉ hiện sidebar cho admin (trang con tự gọi requireAdmin). */
async function AdminOnly({ children }: { children: React.ReactNode }) {
  await requireAdmin()
  return <>{children}</>
}
