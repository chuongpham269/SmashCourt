import Link from "next/link"
import { Suspense } from "react"

import { DesktopNav, MobileMenuButton, MobileNav } from "@/components/main-nav"
import { NavLinks } from "@/components/nav-links"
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
          <Suspense fallback={<UserMenuSkeleton />}>
            <UserMenu />
          </Suspense>
          <Button
            asChild
            size="lg"
            className="bg-highlight font-semibold text-highlight-foreground hover:bg-highlight/85"
          >
            <Link href="/dat-san">Đặt sân ngay</Link>
          </Button>
        </div>
      </div>
    </header>
  )
}
