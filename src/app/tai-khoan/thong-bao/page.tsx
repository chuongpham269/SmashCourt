// Tất cả thông báo của người dùng, mới nhất trước, phân trang ?trang=2.
import { BellOff, ChevronLeft, ChevronRight } from "lucide-react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"
import { Suspense } from "react"

import { NotificationList } from "@/components/notification-list"
import { Button } from "@/components/ui/button"
import { parsePage } from "@/lib/booking-history"
import { getUnreadCount, listNotifications } from "@/lib/notifications"
import { requireUser } from "@/lib/session"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Thông báo" }

export default function NotificationsPage({ searchParams }: PageProps<"/tai-khoan/thong-bao">) {
  return (
    <section className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 md:py-14">
      <h1 className="mb-6 text-5xl font-bold uppercase italic">Thông báo</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
        <Notifications searchParams={searchParams} />
      </Suspense>
    </section>
  )
}

const pageHref = (page: number) => `/tai-khoan/thong-bao${page > 1 ? `?trang=${page}` : ""}`

async function Notifications({
  searchParams,
}: {
  searchParams: PageProps<"/tai-khoan/thong-bao">["searchParams"]
}) {
  const raw = await searchParams
  const requested = parsePage(raw.trang)
  const user = await requireUser(pageHref(requested))
  const [{ items, page, pageCount }, unread] = await Promise.all([
    listNotifications(user.id, requested),
    getUnreadCount(user.id),
  ])
  await io()
  const now = new Date().toISOString()

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed p-10 text-center text-muted-foreground">
        <BellOff className="size-10" />
        <p>
          Chưa có thông báo nào. Khi bạn đặt sân, thanh toán hay hủy đơn, thông báo sẽ hiện ở đây.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* key: danh sách khởi tạo lại khi đổi trang. */}
      <NotificationList key={page} items={items} unread={unread} now={now} />
      {pageCount > 1 && (
        <nav aria-label="Phân trang" className="flex items-center justify-between gap-4">
          <Button asChild variant="outline" aria-disabled={page <= 1}>
            <Link
              href={pageHref(page - 1)}
              className={cn(page <= 1 && "pointer-events-none opacity-50")}
              tabIndex={page <= 1 ? -1 : undefined}
            >
              <ChevronLeft data-icon="inline-start" /> Mới hơn
            </Link>
          </Button>
          <span className="text-sm text-muted-foreground">
            Trang {page}/{pageCount}
          </span>
          <Button asChild variant="outline" aria-disabled={page >= pageCount}>
            <Link
              href={pageHref(page + 1)}
              className={cn(page >= pageCount && "pointer-events-none opacity-50")}
              tabIndex={page >= pageCount ? -1 : undefined}
            >
              Cũ hơn <ChevronRight data-icon="inline-end" />
            </Link>
          </Button>
        </nav>
      )}
    </div>
  )
}
