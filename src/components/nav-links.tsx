import Link from "next/link"

import { isNavActive, mainNav } from "@/lib/site"
import { cn } from "@/lib/utils"

type NavLinksProps = {
  pathname: string | null
  orientation?: "horizontal" | "vertical"
  /** Bọc mỗi link, dùng để đóng menu mobile khi bấm. */
  wrap?: (link: React.ReactElement, href: string) => React.ReactNode
}

export function NavLinks({ pathname, orientation = "horizontal", wrap }: NavLinksProps) {
  return (
    <nav aria-label="Điều hướng chính">
      <ul
        className={cn(
          "flex",
          orientation === "horizontal" ? "items-center gap-1" : "flex-col gap-1"
        )}
      >
        {mainNav.map((item) => {
          const active = isNavActive(item.href, pathname)
          const link = (
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "block rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                orientation === "vertical" && "px-4 py-3 text-base",
                active
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {item.label}
            </Link>
          )
          return <li key={item.href}>{wrap ? wrap(link, item.href) : link}</li>
        })}
      </ul>
    </nav>
  )
}
