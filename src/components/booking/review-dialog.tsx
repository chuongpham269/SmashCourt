"use client"

import { Loader2, Star } from "lucide-react"
import { useRouter } from "next/navigation"
import { useId, useState, useTransition } from "react"
import { toast } from "sonner"

import { submitReviewAction } from "@/app/tai-khoan/don-dat/actions"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { RATING_LABELS } from "@/lib/review-rules"
import { cn } from "@/lib/utils"
import { REVIEW_COMMENT_MAX } from "@/lib/validations/review"

/** Nút "Đánh giá" + hộp thoại chọn 1–5 sao và viết bình luận. Server kiểm tra lại quyền. */
export function ReviewDialog({
  bookingCode,
  summary,
  size = "default",
  className,
}: {
  bookingCode: string
  /** Ví dụ "Sân 2 · Cầu lông, 18:00–19:30 Thứ sáu 11/12/2026". */
  summary: string
  size?: "default" | "lg"
  className?: string
}) {
  const router = useRouter()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const shown = hover || rating

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (rating === 0) {
      setError("Vui lòng chọn số sao.")
      return
    }
    setError(null)
    startTransition(async () => {
      const result = await submitReviewAction({ bookingCode, rating, comment })
      if (result.ok) {
        setOpen(false)
        toast.success(result.message ?? "Cảm ơn bạn đã đánh giá!")
        router.refresh()
        return
      }
      setError(
        result.fieldErrors?.rating ??
          result.fieldErrors?.comment ??
          result.message ??
          "Không gửi được đánh giá."
      )
      if (result.code === "already_reviewed") router.refresh()
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!isPending) setOpen(next)
      }}
    >
      <DialogTrigger asChild>
        <Button size={size} className={cn("w-full", className)}>
          <Star data-icon="inline-start" /> Đánh giá
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Đánh giá sân</DialogTitle>
          <DialogDescription>{summary}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Bạn chấm mấy sao?</legend>
            <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((star) => (
                <label
                  key={star}
                  onMouseEnter={() => setHover(star)}
                  className="cursor-pointer rounded-md p-0.5 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
                >
                  <input
                    type="radio"
                    name={`${id}-rating`}
                    value={star}
                    checked={rating === star}
                    onChange={() => {
                      setRating(star)
                      setError(null)
                    }}
                    className="sr-only"
                    aria-label={`${star} sao – ${RATING_LABELS[star]}`}
                  />
                  <Star
                    aria-hidden
                    className={cn(
                      "size-9 transition-colors",
                      star <= shown
                        ? "fill-amber-400 text-amber-400"
                        : "fill-muted text-muted-foreground/40"
                    )}
                  />
                </label>
              ))}
              <span className="ml-2 text-sm font-medium text-muted-foreground" aria-live="polite">
                {shown > 0 ? RATING_LABELS[shown] : ""}
              </span>
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <label htmlFor={`${id}-comment`} className="text-sm font-medium">
              Bình luận <span className="font-normal text-muted-foreground">(không bắt buộc)</span>
            </label>
            <textarea
              id={`${id}-comment`}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={REVIEW_COMMENT_MAX}
              rows={4}
              placeholder="Mặt sân, ánh sáng, phục vụ... thế nào?"
              className="w-full resize-none rounded-xl border bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <p className="text-right text-xs text-muted-foreground tabular-nums">
              {comment.length}/{REVIEW_COMMENT_MAX}
            </p>
          </div>

          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}

          <Button type="submit" size="lg" className="h-11 w-full" disabled={isPending}>
            {isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
            Gửi đánh giá
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
