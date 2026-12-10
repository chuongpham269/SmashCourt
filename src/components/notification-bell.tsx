import { NotificationBellMenu } from "@/components/notification-bell-menu"
import { getBellData } from "@/lib/notifications"
import { getCurrentUser } from "@/lib/session"

/** Chuông thông báo trên header; chỉ hiện khi đã đăng nhập. Đọc session nên đặt trong <Suspense>. */
export async function NotificationBell() {
  const user = await getCurrentUser()
  if (!user) return null
  return <NotificationBellMenu initial={await getBellData(user.id)} />
}
