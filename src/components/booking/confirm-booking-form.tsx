"use client"

import { Loader2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { createBookingAction } from "@/app/dat-san/actions"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Mã lỗi mà khách cần chọn lại giờ khác (không phải lỗi nhập liệu). */
const CHOOSE_AGAIN = new Set(["slot_taken", "court_blocked", "too_soon", "missing_price"])

export function ConfirmBookingForm({
  courtId,
  date,
  start,
  end,
  backHref,
}: {
  courtId: string
  date: string
  /** "HH:mm" */
  start: string
  end: string
  backHref: string
}) {
  const router = useRouter()
  const [agree, setAgree] = useState(false)
  const [error, setError] = useState<{ message: string; code?: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const result = await createBookingAction({ courtId, date, start, end, agree })
      if (result.ok && result.data) {
        router.push(result.data.redirectTo)
        return
      }
      if (!result.ok) {
        const firstFieldError = result.fieldErrors && Object.values(result.fieldErrors)[0]
        setError({
          message: firstFieldError ?? result.message ?? "Có lỗi xảy ra.",
          code: result.code,
        })
      }
    })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border bg-card p-4 text-sm">
        <input
          type="checkbox"
          checked={agree}
          onChange={(e) => setAgree(e.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-primary"
        />
        <span>
          Tôi đã đọc và đồng ý với chính sách đặt sân và hủy sân ở trên. Sân được giữ trong 15 phút
          để tôi thanh toán.
        </span>
      </label>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <p className="font-medium">{error.message}</p>
          {error.code && CHOOSE_AGAIN.has(error.code) && (
            <Link href={backHref} className="mt-2 inline-block font-semibold underline">
              Chọn giờ khác
            </Link>
          )}
          {error.code === "too_many_active" && (
            <Link href="/tai-khoan/don-dat" className="mt-2 inline-block font-semibold underline">
              Xem các đơn của tôi
            </Link>
          )}
        </div>
      )}

      <Button
        type="submit"
        size="lg"
        disabled={!agree || isPending}
        className={cn(
          "h-12 w-full bg-highlight text-base font-semibold text-highlight-foreground hover:bg-highlight/85"
        )}
      >
        {isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
        {isPending ? "Đang giữ chỗ..." : "Thanh toán"}
      </Button>
    </form>
  )
}
