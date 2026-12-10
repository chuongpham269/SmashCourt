"use server"

import { z } from "zod"

import {
  getBellData,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
} from "@/lib/notifications"
import { getCurrentUser } from "@/lib/session"

export type BellData = { items: NotificationItem[]; unread: number }

const EMPTY: BellData = { items: [], unread: 0 }

/** Dữ liệu mới nhất cho chuông (gọi khi mở dropdown và định kỳ). */
export async function getBellDataAction(): Promise<BellData> {
  const user = await getCurrentUser()
  if (!user) return EMPTY
  return getBellData(user.id)
}

export async function markNotificationReadAction(id: unknown): Promise<BellData> {
  const user = await getCurrentUser()
  if (!user) return EMPTY
  const parsed = z.uuid().safeParse(id)
  if (parsed.success) await markNotificationRead(user.id, parsed.data)
  return getBellData(user.id)
}

export async function markAllNotificationsReadAction(): Promise<BellData> {
  const user = await getCurrentUser()
  if (!user) return EMPTY
  await markAllNotificationsRead(user.id)
  return getBellData(user.id)
}
