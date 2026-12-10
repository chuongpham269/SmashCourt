// Đọc và đánh dấu thông báo của một người dùng (chuông trên header, trang /tai-khoan/thong-bao).
import "server-only"

import { db } from "@/lib/db"

export const BELL_LIMIT = 8
export const NOTIFICATIONS_PAGE_SIZE = 20

export type NotificationItem = {
  id: string
  title: string
  body: string
  link: string | null
  read: boolean
  createdAt: string
}

const select = { id: true, title: true, body: true, link: true, readAt: true, createdAt: true }

function toItem(n: {
  id: string
  title: string
  body: string
  link: string | null
  readAt: Date | null
  createdAt: Date
}): NotificationItem {
  return {
    id: n.id,
    title: n.title,
    body: n.body,
    link: n.link,
    read: n.readAt !== null,
    createdAt: n.createdAt.toISOString(),
  }
}

export async function getUnreadCount(userId: string): Promise<number> {
  return db.notification.count({ where: { userId, readAt: null } })
}

/** Thông báo mới nhất cho dropdown của chuông, kèm số chưa đọc. */
export async function getBellData(userId: string) {
  const [items, unread] = await Promise.all([
    db.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: BELL_LIMIT,
      select,
    }),
    getUnreadCount(userId),
  ])
  return { items: items.map(toItem), unread }
}

export async function listNotifications(userId: string, page: number) {
  const total = await db.notification.count({ where: { userId } })
  const pageCount = Math.max(1, Math.ceil(total / NOTIFICATIONS_PAGE_SIZE))
  const current = Math.min(Math.max(1, page), pageCount)
  const items = await db.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    skip: (current - 1) * NOTIFICATIONS_PAGE_SIZE,
    take: NOTIFICATIONS_PAGE_SIZE,
    select,
  })
  return { items: items.map(toItem), page: current, pageCount, total }
}

/** Đánh dấu đã đọc; chỉ tác động lên thông báo của chính người này. */
export async function markNotificationRead(userId: string, id: string, now = new Date()) {
  const result = await db.notification.updateMany({
    where: { id, userId, readAt: null },
    data: { readAt: now },
  })
  return result.count
}

export async function markAllNotificationsRead(userId: string, now = new Date()) {
  const result = await db.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: now },
  })
  return result.count
}
