import type { NavItem } from "@/lib/site"

/** Các mục trong menu tài khoản, tùy theo vai trò. */
export function accountNav(role: "CUSTOMER" | "ADMIN"): NavItem[] {
  const items: NavItem[] = [
    { href: "/tai-khoan/don-dat", label: "Lịch sử đặt sân" },
    { href: "/tai-khoan/thong-bao", label: "Thông báo" },
    { href: "/tai-khoan", label: "Thông tin tài khoản" },
  ]
  if (role === "ADMIN") items.unshift({ href: "/admin", label: "Trang quản trị" })
  return items
}
