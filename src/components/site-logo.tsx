import Link from "next/link"

import { siteConfig } from "@/lib/site"
import { cn } from "@/lib/utils"

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm",
        className
      )}
      aria-hidden
    >
      <svg
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
      >
        <rect x="3.5" y="5" width="17" height="14" rx="1.5" />
        <path d="M12 5v14M3.5 12h17" />
        <circle cx="16.5" cy="8.5" r="1.6" className="fill-highlight stroke-highlight" />
      </svg>
    </span>
  )
}

export function SiteLogo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="font-heading text-2xl leading-none font-bold tracking-tight uppercase italic">
        {siteConfig.name}
      </span>
    </Link>
  )
}
