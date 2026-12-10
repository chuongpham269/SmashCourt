"use client"

import { Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { saveCourtAction } from "@/app/admin/san/actions"
import { FormRow, invalidProps, selectClass, textareaClass } from "@/components/admin/form-controls"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { sports } from "@/lib/sports"

export type CourtFormValues = {
  name: string
  sport: string
  surface: string
  indoor: boolean
  description: string
  amenities: string
  sortOrder: string
  isActive: boolean
}

export const EMPTY_COURT: CourtFormValues = {
  name: "",
  sport: "BADMINTON",
  surface: "",
  indoor: true,
  description: "",
  amenities: "",
  sortOrder: "0",
  isActive: true,
}

/** Form thêm/sửa sân. `courtId` null là thêm mới (xong thì chuyển sang trang sửa để thêm ảnh). */
export function CourtForm({
  courtId,
  initial,
  sportLocked,
}: {
  courtId: string | null
  initial: CourtFormValues
  /** Sân đã có đơn thì không đổi được môn. */
  sportLocked?: boolean
}) {
  const router = useRouter()
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isPending, startTransition] = useTransition()

  const set = <K extends keyof CourtFormValues>(key: K, value: CourtFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }))

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setErrors({})
    startTransition(async () => {
      const result = await saveCourtAction(courtId, values)
      if (result.ok) {
        toast.success(result.message ?? "Đã lưu.")
        if (!courtId && result.data) router.push(`/admin/san/${result.data.id}`)
        else router.refresh()
        return
      }
      setErrors(result.fieldErrors ?? {})
      toast.error(result.message ?? "Không lưu được.")
    })
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-3xl border bg-card p-6" noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormRow id="court-name" label="Tên sân" error={errors.name}>
          <Input
            id="court-name"
            value={values.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="Sân 11"
            maxLength={60}
            {...invalidProps("court-name", errors.name)}
          />
        </FormRow>
        <FormRow
          id="court-sport"
          label="Môn"
          error={errors.sport}
          description={sportLocked ? "Sân đã có đơn đặt nên không đổi được môn." : undefined}
        >
          <select
            id="court-sport"
            value={values.sport}
            onChange={(e) => set("sport", e.target.value)}
            disabled={sportLocked}
            className={selectClass}
            {...invalidProps("court-sport", errors.sport)}
          >
            {sports.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
        </FormRow>
        <FormRow id="court-surface" label="Mặt sân" error={errors.surface}>
          <Input
            id="court-surface"
            value={values.surface}
            onChange={(e) => set("surface", e.target.value)}
            placeholder="Thảm PU, sân cứng acrylic..."
            maxLength={60}
            {...invalidProps("court-surface", errors.surface)}
          />
        </FormRow>
        <FormRow
          id="court-sort"
          label="Thứ tự hiển thị"
          error={errors.sortOrder}
          description="Số nhỏ hiện trước."
        >
          <Input
            id="court-sort"
            type="number"
            min={0}
            max={999}
            value={values.sortOrder}
            onChange={(e) => set("sortOrder", e.target.value)}
            {...invalidProps("court-sort", errors.sortOrder)}
          />
        </FormRow>
      </div>

      <fieldset className="flex flex-wrap gap-6">
        <legend className="sr-only">Tùy chọn</legend>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={values.indoor}
            onChange={(e) => set("indoor", e.target.checked)}
            className="size-4 accent-primary"
          />
          Sân trong nhà
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={values.isActive}
            onChange={(e) => set("isActive", e.target.checked)}
            className="size-4 accent-primary"
          />
          Hiện cho khách đặt
        </label>
      </fieldset>

      <FormRow id="court-description" label="Mô tả" error={errors.description}>
        <textarea
          id="court-description"
          rows={4}
          maxLength={2000}
          value={values.description}
          onChange={(e) => set("description", e.target.value)}
          className={textareaClass}
          {...invalidProps("court-description", errors.description)}
        />
      </FormRow>

      <FormRow
        id="court-amenities"
        label="Tiện ích"
        error={errors.amenities ?? errors["amenities.0"]}
        description="Mỗi dòng một tiện ích, tối đa 20."
      >
        <textarea
          id="court-amenities"
          rows={4}
          value={values.amenities}
          onChange={(e) => set("amenities", e.target.value)}
          placeholder={"Bãi giữ xe\nPhòng thay đồ\nCho thuê vợt"}
          className={textareaClass}
          {...invalidProps("court-amenities", errors.amenities)}
        />
      </FormRow>

      <div className="flex justify-end">
        <Button type="submit" size="lg" className="h-11 px-6" disabled={isPending}>
          {isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
          {courtId ? "Lưu thay đổi" : "Thêm sân"}
        </Button>
      </div>
    </form>
  )
}
