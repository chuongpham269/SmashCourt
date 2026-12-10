"use client"

import { Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { startPaymentAction } from "@/app/tai-khoan/don-dat/actions"
import { Button } from "@/components/ui/button"

/** Tạo giao dịch mới rồi chuyển sang trang thanh toán của VNPay. */
export function PayButton({ bookingCode }: { bookingCode: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const pay = () => {
    setError(null)
    startTransition(async () => {
      const result = await startPaymentAction(bookingCode)
      if (result.ok && result.data) {
        window.location.assign(result.data.url)
        return
      }
      if (!result.ok) {
        setError(result.message ?? "Không tạo được giao dịch, vui lòng thử lại.")
        if (result.code === "expired" || result.code === "not_payable") router.refresh()
      }
    })
  }

  return (
    <div className="space-y-2">
      <Button
        size="lg"
        onClick={pay}
        disabled={isPending}
        className="h-12 w-full bg-highlight text-base font-semibold text-highlight-foreground hover:bg-highlight/85"
      >
        {isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
        {isPending ? "Đang chuyển sang VNPay..." : "Thanh toán qua VNPay"}
      </Button>
      {error && (
        <p role="alert" className="text-center text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
