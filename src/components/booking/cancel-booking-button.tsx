"use client"

import { Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { cancelBookingAction } from "@/app/tai-khoan/don-dat/actions"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { formatVnd } from "@/lib/format"

/** Nút hủy đơn kèm hộp thoại xác nhận. Server vẫn tự kiểm tra lại quy tắc 24 giờ. */
export function CancelBookingButton({
  bookingCode,
  summary,
  amount,
  deadlineText,
}: {
  bookingCode: string
  /** Ví dụ "Sân 2 · 16:00–18:00 Chủ nhật 13/12". */
  summary: string
  amount: number
  /** Ví dụ "16:00 ngày 12/12/2026". */
  deadlineText: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const confirm = () => {
    setError(null)
    startTransition(async () => {
      const result = await cancelBookingAction(bookingCode)
      if (result.ok) {
        setOpen(false)
        toast.success(result.message ?? "Đã hủy đơn.")
        router.refresh()
        return
      }
      setError(result.message ?? "Không hủy được đơn, vui lòng thử lại.")
      router.refresh()
    })
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!isPending) setOpen(next)
        if (!next) setError(null)
      }}
    >
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          className="w-full border-destructive/40 text-destructive hover:bg-destructive/10"
        >
          Hủy đơn
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Hủy đơn {bookingCode}?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              <p>{summary}</p>
              <p>
                Sau khi hủy, sân được nhả cho người khác ngay và không khôi phục lại được. Khoản
                tiền <strong className="text-foreground">{formatVnd(amount)}</strong> sẽ được{" "}
                <strong className="text-foreground">admin hoàn lại thủ công</strong> (không tự động
                qua VNPay); sân sẽ liên hệ bạn để hoàn tiền.
              </p>
              <p>Hạn chót được hủy đơn này: {deadlineText}.</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Giữ đơn</AlertDialogCancel>
          <Button
            onClick={confirm}
            disabled={isPending}
            className="bg-destructive text-white hover:bg-destructive/90"
          >
            {isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
            Xác nhận hủy
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
