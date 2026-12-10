import type { BookingStatus } from "@/generated/prisma/enums"
import { BOOKING_STATUS_LABEL, BOOKING_STATUS_TONE, type StatusTone } from "@/lib/booking-status"
import { cn } from "@/lib/utils"

const TONE_CLASS: Record<StatusTone, string> = {
  warning: "bg-amber-500/15 text-amber-900 dark:text-amber-200",
  success: "bg-primary/15 text-primary",
  muted: "bg-muted text-muted-foreground",
  danger: "bg-destructive/15 text-destructive",
}

export function BookingStatusBadge({
  status,
  className,
}: {
  status: BookingStatus
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap",
        TONE_CLASS[BOOKING_STATUS_TONE[status]],
        className
      )}
    >
      {BOOKING_STATUS_LABEL[status]}
    </span>
  )
}
