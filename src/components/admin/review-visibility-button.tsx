"use client"

import { Eye, EyeOff, Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { toast } from "sonner"

import { setReviewHiddenAction } from "@/app/admin/danh-gia/actions"
import { Button } from "@/components/ui/button"

export function ReviewVisibilityButton({ id, isHidden }: { id: string; isHidden: boolean }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          const result = await setReviewHiddenAction(id, !isHidden)
          if (result.ok) {
            toast.success(result.message ?? "Đã cập nhật.")
            router.refresh()
          } else toast.error(result.message ?? "Không cập nhật được.")
        })
      }
    >
      {isPending ? (
        <Loader2 className="animate-spin" data-icon="inline-start" />
      ) : isHidden ? (
        <Eye data-icon="inline-start" />
      ) : (
        <EyeOff data-icon="inline-start" />
      )}
      {isHidden ? "Hiện" : "Ẩn"}
    </Button>
  )
}
