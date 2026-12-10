import { Star } from "lucide-react"

import { formatRating } from "@/lib/format"
import type { RatingSummary } from "@/lib/courts"
import { cn } from "@/lib/utils"

/** Dãy 5 sao, tô theo số sao (làm tròn). */
export function Stars({ value, className }: { value: number; className?: string }) {
  const filled = Math.round(value)
  return (
    <span className={cn("inline-flex gap-0.5", className)} aria-label={`${value} trên 5 sao`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={cn(
            "size-4",
            i < filled ? "fill-amber-400 text-amber-400" : "fill-muted text-muted-foreground/30"
          )}
          aria-hidden
        />
      ))}
    </span>
  )
}

/** "★ 4,6 (12 đánh giá)" hoặc "Chưa có đánh giá". */
export function RatingBadge({ rating, className }: { rating: RatingSummary; className?: string }) {
  if (rating.average === null || rating.count === 0) {
    return <span className={cn("text-sm text-muted-foreground", className)}>Chưa có đánh giá</span>
  }
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm", className)}>
      <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden />
      <span className="font-semibold">{formatRating(rating.average)}</span>
      <span className="text-muted-foreground">({rating.count} đánh giá)</span>
    </span>
  )
}
