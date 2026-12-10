"use client"

import { Bell, CheckCheck } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useCallback, useEffect, useState, useTransition } from "react"

import {
  type BellData,
  getBellDataAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/tai-khoan/thong-bao/actions"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { formatRelativeVi } from "@/lib/relative-time"
import { cn } from "@/lib/utils"

const POLL_MS = 60_000

/** Chuông thông báo: số chưa đọc, danh sách mới nhất, đánh dấu đã đọc, bấm để tới đơn. */
export function NotificationBellMenu({ initial }: { initial: BellData }) {
  const router = useRouter()
  const pathname = usePathname()
  const [data, setData] = useState(initial)
  const [, startTransition] = useTransition()

  const refresh = useCallback(() => {
    startTransition(async () => setData(await getBellDataAction()))
  }, [])

  // Cập nhật khi chuyển trang, khi quay lại tab và định kỳ mỗi phút.
  useEffect(() => {
    refresh()
  }, [pathname, refresh])
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh()
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh()
    }, POLL_MS)
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [refresh])

  const open = (id: string, link: string | null, read: boolean) => {
    if (!read) {
      // Cập nhật ngay trên giao diện, server xử lý sau.
      setData((d) => ({
        unread: Math.max(0, d.unread - 1),
        items: d.items.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }))
      startTransition(async () => setData(await markNotificationReadAction(id)))
    }
    if (link) router.push(link)
  }

  const markAll = () => {
    setData((d) => ({ unread: 0, items: d.items.map((n) => ({ ...n, read: true })) }))
    startTransition(async () => setData(await markAllNotificationsReadAction()))
  }

  const now = new Date()
  const badge = data.unread > 99 ? "99+" : String(data.unread)

  return (
    <DropdownMenu onOpenChange={(isOpen) => isOpen && refresh()}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-lg"
          className="relative rounded-full"
          aria-label={
            data.unread > 0 ? `Thông báo, ${data.unread} chưa đọc` : "Thông báo, không có mới"
          }
        >
          <Bell className="size-5" />
          {data.unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-[11px] leading-none font-bold text-white tabular-nums">
              {badge}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <DropdownMenuLabel className="p-0 text-sm font-semibold text-foreground">
            Thông báo
          </DropdownMenuLabel>
          {data.unread > 0 && (
            <button
              type="button"
              onClick={markAll}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <CheckCheck className="size-3.5" /> Đánh dấu tất cả đã đọc
            </button>
          )}
        </div>
        <DropdownMenuSeparator className="m-0" />
        {data.items.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            Chưa có thông báo nào.
          </p>
        ) : (
          <div className="max-h-[min(26rem,70vh)] overflow-y-auto py-1">
            {data.items.map((n) => (
              <DropdownMenuItem
                key={n.id}
                onSelect={() => open(n.id, n.link, n.read)}
                className={cn(
                  "mx-1 flex cursor-pointer items-start gap-3 rounded-lg px-3 py-2.5",
                  !n.read && "bg-primary/5"
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-1.5 size-2 shrink-0 rounded-full",
                    n.read ? "bg-transparent" : "bg-primary"
                  )}
                />
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className={cn("block text-sm", !n.read && "font-semibold")}>
                    {n.title}
                    {!n.read && <span className="sr-only"> (chưa đọc)</span>}
                  </span>
                  <span className="line-clamp-2 block text-xs text-muted-foreground">{n.body}</span>
                  <span className="block text-[11px] text-muted-foreground">
                    {formatRelativeVi(new Date(n.createdAt), now)}
                  </span>
                </span>
              </DropdownMenuItem>
            ))}
          </div>
        )}
        <DropdownMenuSeparator className="m-0" />
        <DropdownMenuItem
          asChild
          className="justify-center rounded-none py-2.5 text-sm font-medium"
        >
          <Link href="/tai-khoan/thong-bao">Xem tất cả thông báo</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
