import { House, Sun } from "lucide-react"
import Image from "next/image"
import Link from "next/link"

import { CourtArt } from "@/components/courts/court-art"
import { RatingBadge } from "@/components/courts/rating"
import { SportIcon } from "@/components/sport-icon"
import type { CourtCard as CourtCardData } from "@/lib/courts"
import { formatVnd } from "@/lib/format"
import { sportByCode } from "@/lib/sports"
import { cn } from "@/lib/utils"

export function CourtCard({ court }: { court: CourtCardData }) {
  const sport = sportByCode(court.sport)
  const PlaceIcon = court.indoor ? House : Sun

  return (
    <Link
      href={`/san/${court.id}`}
      className="group flex flex-col overflow-hidden rounded-3xl border bg-card transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl"
    >
      <div className="relative aspect-[16/9] overflow-hidden bg-muted">
        {court.image ? (
          <Image
            src={court.image}
            alt={court.name}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <CourtArt
            sport={court.sport}
            className="transition-transform duration-300 group-hover:scale-105"
          />
        )}
        <span
          className={cn(
            "absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-background/90 px-2.5 py-1 text-xs font-semibold text-foreground backdrop-blur"
          )}
        >
          <SportIcon sport={sport.slug} className={cn("size-3.5", sport.colorClass)} />
          {sport.name}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="text-2xl font-bold uppercase italic">{court.name}</h3>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <PlaceIcon className="size-4" aria-hidden />
          {court.indoor ? "Trong nhà" : "Ngoài trời"} · {court.surface}
        </p>
        <RatingBadge rating={court.rating} />
        <div className="mt-auto flex items-end justify-between border-t pt-3">
          <p className="text-sm text-muted-foreground">
            {court.priceFrom !== null ? (
              <>
                từ{" "}
                <span className="font-heading text-2xl font-bold text-foreground">
                  {formatVnd(court.priceFrom)}
                </span>
                /giờ
              </>
            ) : (
              "Chưa có bảng giá"
            )}
          </p>
          <span className="text-sm font-medium text-primary group-hover:underline">Chi tiết</span>
        </div>
      </div>
    </Link>
  )
}

export function CourtCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border bg-card" aria-hidden>
      <div className="aspect-[16/9] animate-pulse bg-muted" />
      <div className="space-y-3 p-5">
        <div className="h-7 w-2/3 animate-pulse rounded bg-muted" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
        <div className="h-8 w-1/2 animate-pulse rounded bg-muted" />
      </div>
    </div>
  )
}
