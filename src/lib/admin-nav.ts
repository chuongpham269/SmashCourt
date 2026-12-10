export type AdminNavItem = { href: string; label: string; icon: string; ready: boolean }

/** Mục trong sidebar admin. `ready: false` là trang chưa làm (bước sau). */
export const ADMIN_NAV: AdminNavItem[] = [
  { href: "/admin", label: "Tổng quan", icon: "layout-dashboard", ready: true },
  { href: "/admin/lich", label: "Lịch sân", icon: "calendar-range", ready: false },
  { href: "/admin/don-dat", label: "Đơn đặt", icon: "receipt", ready: false },
  { href: "/admin/san", label: "Sân", icon: "land-plot", ready: true },
  { href: "/admin/bang-gia", label: "Bảng giá", icon: "tags", ready: true },
  { href: "/admin/ngay-le", label: "Ngày lễ", icon: "party-popper", ready: true },
  { href: "/admin/khoa-san", label: "Khóa sân", icon: "lock", ready: true },
  { href: "/admin/danh-gia", label: "Đánh giá", icon: "star", ready: true },
  { href: "/admin/bao-cao", label: "Báo cáo", icon: "chart-column", ready: false },
  { href: "/admin/nhat-ky", label: "Nhật ký", icon: "scroll-text", ready: false },
]

/** Mục đang chọn: khớp chính xác với /admin, các mục khác khớp theo tiền tố. */
export function isAdminNavActive(href: string, pathname: string): boolean {
  if (href === "/admin") return pathname === "/admin"
  return pathname === href || pathname.startsWith(`${href}/`)
}
