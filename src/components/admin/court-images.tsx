"use client"

import { ImagePlus, Loader2, Star, Trash2 } from "lucide-react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useRef, useState, useTransition } from "react"
import { toast } from "sonner"

import {
  attachCourtImageAction,
  createImageUploadAction,
  removeCourtImageAction,
  setCoverImageAction,
} from "@/app/admin/san/actions"
import { Button } from "@/components/ui/button"

const ACCEPT = "image/jpeg,image/png,image/webp"
const MAX_BYTES = 5 * 1024 * 1024
const MAX_IMAGES = 8

/** Quản lý ảnh sân: tải lên Supabase Storage, xóa, đặt ảnh bìa (ảnh đầu tiên). */
export function CourtImages({ courtId, images }: { courtId: string; images: string[] }) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setError(null)
    const list = Array.from(files).slice(0, MAX_IMAGES - images.length)
    setUploading(true)
    let added = 0
    try {
      for (const file of list) {
        if (!ACCEPT.split(",").includes(file.type)) {
          setError(`${file.name}: chỉ nhận ảnh JPG, PNG hoặc WebP.`)
          continue
        }
        if (file.size > MAX_BYTES) {
          setError(`${file.name}: ảnh tối đa 5 MB.`)
          continue
        }
        const ticket = await createImageUploadAction(courtId, { type: file.type, size: file.size })
        if (!ticket.ok || !ticket.data) {
          setError(ticket.ok ? "Không tạo được link tải ảnh." : (ticket.message ?? null))
          break
        }
        const response = await fetch(ticket.data.uploadUrl, {
          method: "PUT",
          headers: { "content-type": file.type, "x-upsert": "false" },
          body: file,
        })
        if (!response.ok) {
          setError(`${file.name}: tải lên thất bại (${response.status}).`)
          continue
        }
        const saved = await attachCourtImageAction(courtId, ticket.data.path)
        if (!saved.ok) {
          setError(saved.message ?? "Không lưu được ảnh.")
          continue
        }
        added++
      }
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
    if (added > 0) {
      toast.success(`Đã thêm ${added} ảnh.`)
      router.refresh()
    }
  }

  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) => {
    setError(null)
    startTransition(async () => {
      const result = await fn()
      if (result.ok) {
        toast.success(result.message ?? "Đã xong.")
        router.refresh()
      } else setError(result.message ?? "Không thực hiện được.")
    })
  }

  return (
    <section className="space-y-4 rounded-3xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Ảnh sân</h2>
          <p className="text-sm text-muted-foreground">
            JPG, PNG hoặc WebP, tối đa 5 MB mỗi ảnh, {MAX_IMAGES} ảnh mỗi sân. Ảnh đầu tiên là ảnh
            bìa.
          </p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          multiple
          className="sr-only"
          id="court-image-input"
          onChange={(e) => upload(e.target.files)}
          disabled={uploading || images.length >= MAX_IMAGES}
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => inputRef.current?.click()}
          disabled={uploading || images.length >= MAX_IMAGES}
        >
          {uploading ? (
            <Loader2 className="animate-spin" data-icon="inline-start" />
          ) : (
            <ImagePlus data-icon="inline-start" />
          )}
          {uploading ? "Đang tải lên..." : "Thêm ảnh"}
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      {images.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          Chưa có ảnh. Trang sân sẽ hiện hình minh họa theo môn.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {images.map((url, index) => (
            <li key={url} className="group relative overflow-hidden rounded-2xl border bg-muted">
              <Image
                src={url}
                alt={`Ảnh sân ${index + 1}`}
                width={320}
                height={240}
                className="aspect-[4/3] w-full object-cover"
              />
              {index === 0 && (
                <span className="absolute top-2 left-2 rounded-full bg-background/90 px-2 py-0.5 text-xs font-semibold">
                  Ảnh bìa
                </span>
              )}
              <div className="absolute inset-x-2 bottom-2 flex justify-end gap-1">
                {index > 0 && (
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="secondary"
                    disabled={isPending}
                    onClick={() => run(() => setCoverImageAction(courtId, url))}
                    aria-label={`Đặt ảnh ${index + 1} làm ảnh bìa`}
                  >
                    <Star />
                  </Button>
                )}
                <Button
                  type="button"
                  size="icon-sm"
                  variant="secondary"
                  disabled={isPending}
                  onClick={() => run(() => removeCourtImageAction(courtId, url))}
                  aria-label={`Xóa ảnh ${index + 1}`}
                  className="text-destructive"
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
