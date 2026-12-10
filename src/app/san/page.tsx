import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { CourtCard, CourtCardSkeleton } from "@/components/courts/court-card"
import { SportIcon } from "@/components/sport-icon"
import { getCourtCards } from "@/lib/courts"
import { sportBySlug, sports } from "@/lib/sports"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Danh sách sân",
  description:
    "30 sân cầu lông, tennis, pickleball: xem mặt sân, tiện ích, giá theo khung giờ và đánh giá của người chơi.",
}

export default function CourtsPage({ searchParams }: PageProps<"/san">) {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 md:py-16">
      <div className="mb-8 max-w-2xl space-y-2">
        <h1 className="text-5xl font-bold uppercase italic sm:text-6xl">Các sân</h1>
        <p className="text-muted-foreground">
          Chọn môn để xem sân, giá theo khung giờ và đánh giá của người chơi.
        </p>
      </div>
      <Suspense fallback={<CourtsSkeleton />}>
        <CourtsList searchParams={searchParams} />
      </Suspense>
    </section>
  )
}

async function CourtsList({ searchParams }: { searchParams: PageProps<"/san">["searchParams"] }) {
  const { mon } = await searchParams
  const selected = sportBySlug(typeof mon === "string" ? mon : undefined)
  const courts = await getCourtCards()
  const visible = selected ? courts.filter((c) => c.sport === selected.code) : courts

  const tabs = [
    { href: "/san", label: "Tất cả", count: courts.length, active: !selected, slug: null },
    ...sports.map((s) => ({
      href: `/san?mon=${s.slug}`,
      label: s.name,
      count: courts.filter((c) => c.sport === s.code).length,
      active: selected?.slug === s.slug,
      slug: s.slug,
    })),
  ]

  return (
    <>
      <nav aria-label="Lọc theo môn" className="mb-8 flex gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            scroll={false}
            aria-current={tab.active ? "page" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
              tab.active
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card hover:border-primary/40 hover:text-foreground"
            )}
          >
            {tab.slug && <SportIcon sport={tab.slug} className="size-4" />}
            {tab.label}
            <span className={cn("text-xs", tab.active ? "opacity-80" : "text-muted-foreground")}>
              {tab.count}
            </span>
          </Link>
        ))}
      </nav>

      {visible.length === 0 ? (
        <p className="rounded-3xl border border-dashed p-10 text-center text-muted-foreground">
          Hiện chưa có sân nào đang hoạt động.
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((court) => (
            <CourtCard key={court.id} court={court} />
          ))}
        </div>
      )}
    </>
  )
}

function CourtsSkeleton() {
  return (
    <>
      <div className="mb-8 flex gap-2" aria-hidden>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-10 w-28 animate-pulse rounded-full bg-muted" />
        ))}
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <CourtCardSkeleton key={i} />
        ))}
      </div>
    </>
  )
}
