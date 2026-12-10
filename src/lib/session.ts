// Lớp truy cập session (Data Access Layer). Mọi trang và server action cần biết "ai đang đăng nhập"
// hoặc cần kiểm tra quyền đều đi qua đây, KHÔNG tin vào proxy hay giao diện.
//
// Lưu ý Next.js 16 (Cache Components): các hàm này đọc cookie, nên component gọi chúng phải nằm
// trong <Suspense>.
import "server-only"

import { io } from "next/cache"
import { notFound, redirect } from "next/navigation"
import { cache } from "react"

import { auth } from "@/auth"
import { db } from "@/lib/db"

export type CurrentUser = {
  id: string
  name: string
  email: string
  phone: string | null
  image: string | null
  role: "CUSTOMER" | "ADMIN"
  createdAt: Date
}

/**
 * Người dùng đang đăng nhập, đọc lại từ database (để quyền luôn đúng kể cả khi admin vừa đổi role
 * hay xóa tài khoản). Trả về null nếu chưa đăng nhập. Gọi nhiều lần trong một request chỉ truy vấn một lần.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Báo cho Next.js đây là dữ liệu theo từng request: auth() dùng crypto (giải mã JWT), nếu không
  // có io() thì Next.js báo lỗi "unstable value" khi prerender.
  await io()
  const session = await auth()
  const userId = session?.user?.id
  if (!userId) return null

  return db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      image: true,
      role: true,
      createdAt: true,
    },
  })
})

export function loginUrl(callbackPath: string): string {
  return `/dang-nhap?callbackUrl=${encodeURIComponent(callbackPath)}`
}

/** Bắt buộc đăng nhập; chưa đăng nhập thì chuyển tới trang đăng nhập rồi quay lại `callbackPath`. */
export async function requireUser(callbackPath = "/"): Promise<CurrentUser> {
  const user = await getCurrentUser()
  if (!user) redirect(loginUrl(callbackPath))
  return user
}

/** Bắt buộc là admin. Người không phải admin thấy trang 404 (không tiết lộ khu vực quản trị tồn tại). */
export async function requireAdmin(callbackPath = "/admin"): Promise<CurrentUser> {
  const user = await requireUser(callbackPath)
  if (user.role !== "ADMIN") notFound()
  return user
}

/**
 * Dùng trong server action của admin: trả về admin hiện tại, hoặc null nếu chưa đăng nhập hay
 * không phải admin (action tự trả lỗi, không redirect).
 */
export async function requireAdminAction(): Promise<CurrentUser | null> {
  const user = await getCurrentUser()
  return user?.role === "ADMIN" ? user : null
}
