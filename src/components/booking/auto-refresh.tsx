"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"

/** Tải lại dữ liệu trang mỗi vài giây, dừng sau `maxTries` lần (chờ IPN của VNPay về). */
export function AutoRefresh({
  intervalMs = 3000,
  maxTries = 20,
}: {
  intervalMs?: number
  maxTries?: number
}) {
  const router = useRouter()
  useEffect(() => {
    let tries = 0
    const timer = setInterval(() => {
      tries += 1
      router.refresh()
      if (tries >= maxTries) clearInterval(timer)
    }, intervalMs)
    return () => clearInterval(timer)
  }, [router, intervalMs, maxTries])
  return null
}
