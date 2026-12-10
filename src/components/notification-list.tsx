"use client"

import { CheckCheck } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/tai-khoan/thong-bao/actions"
import { Button } from "@/components/ui/button"
import type { NotificationItem } from "@/lib/notifications"
import { formatRelativeVi } from "@/lib/relative-time"
import { cn } from "@/lib/utils"

/** Danh sách thông báo đầy đủ (một trang). */
export function NotificationList({
  items: initial,
  unread,
  now,
}: {
  items: NotificationItem[]
  unread: number
  now: string
}) {
  const router = useRouter()
  const [items, setItems] = useState(initial)
  const [unreadCount, setUnreadCount] = useState(unread)
  const [isPending, startTransition] = useTransition()

  const open = (n: NotificationItem) => {
    if (!n.read) {
      setItems((list) => list.map((x) => (x.id === n.id ? { ...x, read: true } : x)))
      setUnreadCount((c) => Math.max(0, c - 1))
      startTransition(async () => {
        await markNotificationReadAction(n.id)
      })
    }
    if (n.link) router.push(n.link)
  }

  const markAll = () => {
    setItems((list) => list.map((x) => ({ ...x, read: true })))
    setUnreadCount(0)
    startTransition(async () => {
      await markAllNotificationsReadAction()
      router.refresh()
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {unreadCount > 0 ? `${unreadCount} thông báo chưa đọc` : "Bạn đã đọc hết thông báo."}
        </p>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAll} disabled={isPending}>
            <CheckCheck data-icon="inline-start" /> Đánh dấu tất cả đã đọc
          </Button>
        )}
      </div>
      <ul className="divide-y overflow-hidden rounded-3xl border bg-card">
        {items.map((n) => (
          <li key={n.id}>
            <button
              type="button"
              onClick={() => open(n)}
              className={cn(
                "flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-muted/60",
                !n.read && "bg-primary/5"
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "mt-2 size-2 shrink-0 rounded-full",
                  n.read ? "bg-transparent" : "bg-primary"
                )}
              />
              <span className="min-w-0 flex-1 space-y-1">
                <span className={cn("block", !n.read && "font-semibold")}>
                  {n.title}
                  {!n.read && <span className="sr-only"> (chưa đọc)</span>}
                </span>
                <span className="block text-sm text-muted-foreground">{n.body}</span>
                <span className="block text-xs text-muted-foreground">
                  {formatRelativeVi(new Date(n.createdAt), new Date(now))}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
