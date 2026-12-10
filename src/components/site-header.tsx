import Link from "next/link"
import { Suspense } from "react"

import { DesktopNav, MobileMenuButton, MobileNav } from "@/components/main-nav"
import { NavLinks } from "@/components/nav-links"
import { NotificationBell } from "@/components/notification-bell"
import { SiteLogo } from "@/components/site-logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"
import { MobileAccount, UserMenu, UserMenuSkeleton } from "@/components/user-menu"

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <div className="md:hidden">
          <Suspense fallback={<MobileMenuButton disabled />}>
            <MobileNav
              account={
                <Suspense fallback={null}>
                  <MobileAccount />
                </Suspense>
              }
            />
          </Suspense>
        </div>

        <SiteLogo />

        <div className="ml-6 hidden md:block">
          <Suspense fallback={<NavLinks pathname={null} />}>
            <DesktopNav />
          </Suspense>
        </div>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <ThemeToggle />
          <Suspense fallback={null}>
            <NotificationBell />
          </Suspense>
          {/* Trên mobile, phần tài khoản nằm trong menu trượt (MobileAccount). */}
          <div className="hidden md:block">
            <Suspense fallback={<UserMenuSkeleton />}>
              <UserMenu />
            </Suspense>
          </div>
          <Button
            asChild
            size="lg"
            className="bg-highlight px-3 font-semibold text-highlight-foreground hover:bg-highlight/85 sm:px-4"
          >
            <Link href="/dat-san">
              <span>
                Đặt sân<span className="hidden sm:inline"> ngay</span>
              </span>
            </Link>
          </Button>
        </div>
      </div>
    </header>
  )
}
