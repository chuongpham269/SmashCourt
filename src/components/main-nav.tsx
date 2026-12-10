"use client"

import { Menu } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { NavLinks } from "@/components/nav-links"
import { SiteLogo } from "@/components/site-logo"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { siteConfig } from "@/lib/site"

/** Menu ngang trên desktop, đánh dấu mục đang mở. Cần bọc trong <Suspense> vì dùng usePathname. */
export function DesktopNav() {
  const pathname = usePathname()
  return <NavLinks pathname={pathname} />
}

export function MobileMenuButton(props: React.ComponentProps<typeof Button>) {
  return (
    <Button variant="ghost" size="icon" aria-label="Mở menu" {...props}>
      <Menu className="size-5" />
    </Button>
  )
}

/** Menu trượt trên mobile. Cần bọc trong <Suspense> vì dùng usePathname. */
export function MobileNav() {
  const pathname = usePathname()

  return (
    <Sheet>
      <SheetTrigger asChild>
        <MobileMenuButton />
      </SheetTrigger>
      <SheetContent side="left" className="w-72">
        <SheetHeader>
          <SheetTitle asChild>
            <div>
              <SheetClose asChild>
                <SiteLogo />
              </SheetClose>
            </div>
          </SheetTitle>
          <SheetDescription>{siteConfig.tagline}</SheetDescription>
        </SheetHeader>
        <div className="px-2">
          <NavLinks
            pathname={pathname}
            orientation="vertical"
            wrap={(link) => <SheetClose asChild>{link}</SheetClose>}
          />
        </div>
        <SheetFooter>
          <SheetClose asChild>
            <Button asChild variant="outline" size="lg" className="h-11 text-base">
              <Link href="/dang-nhap">Đăng nhập</Link>
            </Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
