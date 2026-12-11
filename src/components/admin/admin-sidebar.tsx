"use client"

import {
  ChartColumn,
  LandPlot,
  LayoutDashboard,
  Lock,
  PartyPopper,
  Star,
  Tags,
  type LucideIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { ADMIN_NAV, isAdminNavActive } from "@/lib/admin-nav"
import { cn } from "@/lib/utils"

const ICONS: Record<string, LucideIcon> = {
  "layout-dashboard": LayoutDashboard,
  "land-plot": LandPlot,
  tags: Tags,
  "party-popper": PartyPopper,
  lock: Lock,
  star: Star,
  "chart-column": ChartColumn,
}

/** Sidebar admin: cột dọc trên desktop, thanh cuộn ngang trên mobile. */
export function AdminSidebar() {
  const pathname = usePathname()
  return (
    <nav aria-label="Quản trị" className="lg:sticky lg:top-24">
      <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:px-0 lg:pb-0">
        {ADMIN_NAV.map((item) => {
          const Icon = ICONS[item.icon]
          const active = isAdminNavActive(item.href, pathname)
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
                  active
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="size-4" aria-hidden />
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
