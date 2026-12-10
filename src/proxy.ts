// Proxy (Next.js 16, trước đây gọi là Middleware): kiểm tra nhanh dựa trên cookie session,
// chạy trước khi trang được render. Đây chỉ là lớp chặn sớm cho trải nghiệm tốt hơn;
// kiểm tra quyền thật sự nằm ở requireUser()/requireAdmin() trong từng trang và server action.
import { NextResponse } from "next/server"

import { auth } from "@/auth"

/** Trang cần đăng nhập. */
const PROTECTED_PREFIXES = ["/tai-khoan", "/admin", "/dat-san/xac-nhan"]
/** Trang chỉ dành cho người chưa đăng nhập. */
const GUEST_ONLY_PATHS = ["/dang-nhap", "/dang-ky", "/quen-mat-khau"]

export default auth((request) => {
  const { pathname, search } = request.nextUrl
  const isLoggedIn = Boolean(request.auth?.user)

  const needsLogin = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
  if (needsLogin && !isLoggedIn) {
    const url = new URL("/dang-nhap", request.nextUrl)
    url.searchParams.set("callbackUrl", `${pathname}${search}`)
    return NextResponse.redirect(url)
  }

  if (GUEST_ONLY_PATHS.includes(pathname) && isLoggedIn) {
    return NextResponse.redirect(new URL("/", request.nextUrl))
  }

  return NextResponse.next()
})

export const config = {
  matcher: [
    "/tai-khoan/:path*",
    "/admin/:path*",
    "/dat-san/xac-nhan",
    "/dang-nhap",
    "/dang-ky",
    "/quen-mat-khau",
  ],
}
