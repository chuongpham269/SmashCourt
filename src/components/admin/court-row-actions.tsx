"use client"

import { Eye, EyeOff, Loader2, Pencil, Trash2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { toast } from "sonner"

import { deleteCourtAction, setCourtActiveAction } from "@/app/admin/san/actions"
import { ConfirmActionButton } from "@/components/admin/confirm-action-button"
import { Button } from "@/components/ui/button"

export function CourtRowActions({
  court,
}: {
  court: { id: string; name: string; isActive: boolean; bookingCount: number }
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const toggle = () =>
    startTransition(async () => {
      const result = await setCourtActiveAction(court.id, !court.isActive)
      if (result.ok) {
        toast.success(result.message ?? "Đã cập nhật.")
        router.refresh()
      } else toast.error(result.message ?? "Không cập nhật được.")
    })

  return (
    <div className="flex flex-wrap justify-end gap-1">
      <Button asChild size="sm" variant="outline">
        <Link href={`/admin/san/${court.id}`}>
          <Pencil data-icon="inline-start" /> Sửa
        </Link>
      </Button>
      <Button size="sm" variant="outline" onClick={toggle} disabled={isPending}>
        {isPending ? (
          <Loader2 className="animate-spin" data-icon="inline-start" />
        ) : court.isActive ? (
          <EyeOff data-icon="inline-start" />
        ) : (
          <Eye data-icon="inline-start" />
        )}
        {court.isActive ? "Ẩn" : "Hiện"}
      </Button>
      {court.bookingCount === 0 && (
        <ConfirmActionButton
          trigger={
            <Button size="sm" variant="outline" className="text-destructive">
              <Trash2 data-icon="inline-start" /> Xóa
            </Button>
          }
          title={`Xóa ${court.name}?`}
          description={
            <p>
              Sân chưa có đơn nào nên xóa được. Giá riêng, lịch khóa và ảnh của sân cũng bị xóa.
            </p>
          }
          confirmLabel="Xóa sân"
          action={() => deleteCourtAction(court.id)}
        />
      )}
    </div>
  )
}
