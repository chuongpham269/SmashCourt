export type AdminNavItem = { href: string; label: string; icon: string }

/** Mục trong sidebar admin. */
export const ADMIN_NAV: AdminNavItem[] = [
  { href: "/admin", label: "Tổng quan", icon: "layout-dashboard" },
  { href: "/admin/san", label: "Sân", icon: "land-plot" },
  { href: "/admin/bang-gia", label: "Bảng giá", icon: "tags" },
  { href: "/admin/ngay-le", label: "Ngày lễ", icon: "party-popper" },
  { href: "/admin/khoa-san", label: "Khóa sân", icon: "lock" },
  { href: "/admin/danh-gia", label: "Đánh giá", icon: "star" },
  { href: "/admin/bao-cao", label: "Báo cáo", icon: "chart-column" },
]

/** Mục đang chọn: khớp chính xác với /admin, các mục khác khớp theo tiền tố. */
export function isAdminNavActive(href: string, pathname: string): boolean {
  if (href === "/admin") return pathname === "/admin"
  return pathname === href || pathname.startsWith(`${href}/`)
}
