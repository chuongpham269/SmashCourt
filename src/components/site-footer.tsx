import { Clock, Mail, MapPin, Phone } from "lucide-react"
import Link from "next/link"

import { SiteLogo } from "@/components/site-logo"
import { mainNav, siteConfig } from "@/lib/site"
import { sports } from "@/lib/sports"

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t bg-muted/40">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div className="space-y-3">
          <SiteLogo />
          <p className="max-w-xs text-sm text-muted-foreground">{siteConfig.description}</p>
        </div>

        <div>
          <h2 className="mb-3 text-lg font-semibold">Khám phá</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {mainNav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="hover:text-foreground">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="mb-3 text-lg font-semibold">Môn thể thao</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {sports.map((sport) => (
              <li key={sport.slug}>
                <Link href={`/san?mon=${sport.slug}`} className="hover:text-foreground">
                  {sport.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="mb-3 text-lg font-semibold">Liên hệ</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0" /> {siteConfig.address}
            </li>
            <li className="flex items-center gap-2">
              <Phone className="size-4 shrink-0" /> {siteConfig.phone}
            </li>
            <li className="flex items-center gap-2">
              <Mail className="size-4 shrink-0" /> {siteConfig.email}
            </li>
            <li className="flex items-center gap-2">
              <Clock className="size-4 shrink-0" /> Mở cửa {siteConfig.openingHours} mỗi ngày
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t">
        <p className="mx-auto max-w-6xl px-4 py-4 text-xs text-muted-foreground sm:px-6">
          © {siteConfig.name}. Đồ án môn học.
        </p>
      </div>
    </footer>
  )
}
