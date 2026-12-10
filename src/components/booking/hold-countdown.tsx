"use client"

import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

import { cn } from "@/lib/utils"

const format = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`
}

/** Đếm ngược thời gian giữ chỗ. Hết giờ thì tải lại dữ liệu trang để hiện trạng thái hết hạn. */
export function HoldCountdown({ expiresAt }: { expiresAt: string }) {
  const router = useRouter()
  const deadline = new Date(expiresAt).getTime()
  const [remaining, setRemaining] = useState<number | null>(null)

  useEffect(() => {
    const tick = () => {
      const left = deadline - Date.now()
      setRemaining(left)
      if (left <= 0) {
        clearInterval(timer)
        router.refresh()
      }
    }
    const timer = setInterval(tick, 1000)
    tick()
    return () => clearInterval(timer)
  }, [deadline, router])

  const urgent = remaining !== null && remaining < 3 * 60_000
  return (
    <div
      className={cn(
        "rounded-3xl border p-6 text-center",
        urgent ? "border-destructive/40 bg-destructive/10" : "border-highlight/60 bg-highlight/15"
      )}
    >
      <p className="text-sm font-medium text-muted-foreground">Sân đang được giữ cho bạn trong</p>
      <p
        className={cn("font-heading text-6xl font-bold tabular-nums", urgent && "text-destructive")}
        role="timer"
        aria-live="off"
      >
        {remaining === null ? "--:--" : format(remaining)}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        Thanh toán trước khi hết giờ, nếu không đơn sẽ tự hủy và sân được nhả cho người khác.
      </p>
    </div>
  )
}
