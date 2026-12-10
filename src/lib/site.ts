export const siteConfig = {
  name: "SmashCourt",
  tagline: "Đặt sân cầu lông, tennis, pickleball trong 60 giây",
  description:
    "Xem lịch trống theo thời gian thực, chọn giờ, thanh toán online và ra sân. Mở cửa 07:00–22:00 mỗi ngày.",
  openingHours: "07:00–22:00",
  address: "[Địa chỉ cơ sở]",
  phone: "[Số điện thoại]",
  email: "[Email liên hệ]",
}

export type NavItem = {
  href: string
  label: string
}

export const mainNav: NavItem[] = [
  { href: "/", label: "Trang chủ" },
  { href: "/san", label: "Sân" },
  { href: "/dat-san", label: "Đặt sân" },
]

/** Link đang chọn: trang chủ phải khớp tuyệt đối, các mục khác khớp theo tiền tố. */
export function isNavActive(href: string, pathname: string | null | undefined): boolean {
  if (!pathname) return false
  if (href === "/") return pathname === "/"
  return pathname === href || pathname.startsWith(`${href}/`)
}
