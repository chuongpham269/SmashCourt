"use client"

import { Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { startPaymentAction } from "@/app/tai-khoan/don-dat/actions"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Tạo giao dịch mới rồi chuyển sang trang thanh toán của VNPay. */
export function PayButton({
  bookingCode,
  label = "Thanh toán qua VNPay",
  size = "lg",
  variant = "highlight",
}: {
  bookingCode: string
  label?: string
  size?: "lg" | "default"
  /** "outline" khi đứng cạnh nút chuyển khoản. */
  variant?: "highlight" | "outline"
}) {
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
        size={size}
        variant={variant === "outline" ? "outline" : "default"}
        onClick={pay}
        disabled={isPending}
        className={cn(
          "w-full font-semibold",
          variant === "highlight" && "bg-highlight text-highlight-foreground hover:bg-highlight/85",
          size === "lg" && "h-12 text-base"
        )}
      >
        {isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
        {isPending ? "Đang chuyển sang VNPay..." : label}
      </Button>
      {error && (
        <p role="alert" className="text-center text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
