"use client"

import Image from "next/image"
import { useState } from "react"

import { CourtArt } from "@/components/courts/court-art"
import type { SportCode } from "@/lib/sports"
import { cn } from "@/lib/utils"

/** Ảnh lớn + dãy ảnh nhỏ để chọn. Sân chưa có ảnh thì hiện hình minh họa mặt sân. */
export function CourtGallery({
  images,
  name,
  sport,
}: {
  images: string[]
  name: string
  sport: SportCode
}) {
  const [active, setActive] = useState(0)

  if (images.length === 0) {
    return (
      <div className="aspect-[16/9] overflow-hidden rounded-3xl border">
        <CourtArt sport={sport} />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-[16/9] overflow-hidden rounded-3xl border bg-muted">
        <Image
          src={images[active]}
          alt={`${name}, ảnh ${active + 1}`}
          fill
          priority
          sizes="(min-width: 1024px) 60vw, 100vw"
          className="object-cover"
        />
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Xem ảnh ${i + 1}`}
              aria-pressed={i === active}
              className={cn(
                "relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-xl border-2",
                i === active ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"
              )}
            >
              <Image src={src} alt="" fill sizes="96px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
