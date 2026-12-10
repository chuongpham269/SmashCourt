"use client"

import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

import { AVAILABILITY_EVENT, availabilityTopic } from "@/lib/availability-topic"
import type { SportCode } from "@/lib/sports"
import { getBrowserSupabase } from "@/lib/supabase-browser"

export type LiveStatus = "off" | "connecting" | "live" | "error"

/**
 * Nghe kênh Realtime của (môn, ngày) đang xem. Có tin thì tải lại dữ liệu lưới từ server
 * (router.refresh giữ nguyên trạng thái giao diện như ô đang chọn). Gom các tin đến dồn dập
 * thành một lần tải lại. Mất kết nối rồi nối lại, hoặc quay lại tab, cũng tải lại cho chắc.
 */
export function useAvailabilityLive(sport: SportCode, date: string): LiveStatus {
  const router = useRouter()
  const [status, setStatus] = useState<LiveStatus>(() =>
    getBrowserSupabase() ? "connecting" : "off"
  )

  useEffect(() => {
    const supabase = getBrowserSupabase()
    if (!supabase) return

    let timer: ReturnType<typeof setTimeout> | undefined
    let wasLive = false
    const refresh = () => {
      clearTimeout(timer)
      timer = setTimeout(() => router.refresh(), 400)
    }

    const channel = supabase
      .channel(availabilityTopic(sport, date))
      .on("broadcast", { event: AVAILABILITY_EVENT }, refresh)
      .subscribe((state) => {
        if (state === "SUBSCRIBED") {
          // Nối lại sau khi rớt mạng: có thể đã lỡ tin, tải lại một lần.
          if (wasLive) refresh()
          wasLive = true
          setStatus("live")
        } else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT") {
          setStatus("error")
        } else if (state === "CLOSED") {
          setStatus("connecting")
        }
      })

    const onVisible = () => {
      if (document.visibilityState === "visible") refresh()
    }
    document.addEventListener("visibilitychange", onVisible)

    return () => {
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", onVisible)
      void supabase.removeChannel(channel)
    }
  }, [sport, date, router])

  return status
}
