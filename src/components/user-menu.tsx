import { LogOut } from "lucide-react"
import Link from "next/link"

import { logoutAction } from "@/app/(auth)/actions"
import { UserMenuDropdown } from "@/components/user-menu-dropdown"
import { Button } from "@/components/ui/button"
import { SheetClose } from "@/components/ui/sheet"
import { accountNav } from "@/lib/account-nav"
import { getCurrentUser } from "@/lib/session"

// Các component dưới đây đọc session (cookie) nên phải đặt trong <Suspense>.

/** Góc phải header trên desktop: nút Đăng nhập hoặc avatar + menu tài khoản. */
export async function UserMenu() {
  const user = await getCurrentUser()
  if (!user) {
    return (
      <Button asChild variant="outline" size="lg" className="hidden sm:inline-flex">
        <Link href="/dang-nhap">Đăng nhập</Link>
      </Button>
    )
  }
  return <UserMenuDropdown user={{ name: user.name, email: user.email, role: user.role }} />
}

/** Khung giữ chỗ khi đang đọc session. */
export function UserMenuSkeleton() {
  return <div className="size-9 animate-pulse rounded-full bg-muted" aria-hidden />
}

/** Phần tài khoản ở cuối menu trượt trên mobile. */
export async function MobileAccount() {
  const user = await getCurrentUser()
  if (!user) {
    return (
      <div className="grid gap-2">
        <SheetClose asChild>
          <Button asChild size="lg" className="h-11 text-base">
            <Link href="/dang-nhap">Đăng nhập</Link>
          </Button>
        </SheetClose>
        <SheetClose asChild>
          <Button asChild variant="outline" size="lg" className="h-11 text-base">
            <Link href="/dang-ky">Đăng ký</Link>
          </Button>
        </SheetClose>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-muted p-3">
        <p className="truncate font-semibold">{user.name}</p>
        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
      </div>
      <ul className="space-y-1">
        {accountNav(user.role).map((item) => (
          <li key={item.href}>
            <SheetClose asChild>
              <Link
                href={item.href}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {item.label}
              </Link>
            </SheetClose>
          </li>
        ))}
      </ul>
      <form action={logoutAction}>
        <Button type="submit" variant="outline" size="lg" className="h-11 w-full text-base">
          <LogOut data-icon="inline-start" /> Đăng xuất
        </Button>
      </form>
    </div>
  )
}
