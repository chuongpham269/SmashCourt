"use server"

import { updateTag } from "next/cache"
import { z } from "zod"

import { type ActionResult, invalidInput } from "@/lib/action-result"
import {
  createCourt,
  deleteCourt,
  getAdminCourt,
  setCourtActive,
  setCourtImages,
  updateCourt,
} from "@/lib/admin-courts"
import { NOT_ADMIN } from "@/lib/admin-shared"
import { COURTS_TAG } from "@/lib/courts"
import { requireAdminAction } from "@/lib/session"
import {
  createImageUpload,
  deleteImages,
  IMAGE_TYPES,
  type ImageType,
  imageExists,
  isCourtImagePath,
  MAX_IMAGE_BYTES,
  MAX_IMAGES_PER_COURT,
  pathOfPublicUrl,
  publicImageUrl,
  StorageNotConfigured,
} from "@/lib/storage"
import { courtSchema } from "@/lib/validations/admin"

const idSchema = z.uuid()

export async function saveCourtAction(
  id: string | null,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const admin = await requireAdminAction()
  if (!admin) return NOT_ADMIN
  const parsed = courtSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)
  if (id !== null && !idSchema.safeParse(id).success) {
    return { ok: false, message: "Sân không hợp lệ." }
  }

  const result = id
    ? await updateCourt(id, parsed.data, admin.id)
    : await createCourt(parsed.data, admin.id)
  if (!result.ok) {
    return {
      ok: false,
      code: result.code,
      message: result.message,
      fieldErrors: result.field ? { [result.field]: result.message } : undefined,
    }
  }
  updateTag(COURTS_TAG)
  return { ok: true, message: id ? "Đã lưu thay đổi." : "Đã thêm sân.", data: { id: result.id } }
}

export async function setCourtActiveAction(id: unknown, isActive: unknown): Promise<ActionResult> {
  const admin = await requireAdminAction()
  if (!admin) return NOT_ADMIN
  if (!idSchema.safeParse(id).success || typeof isActive !== "boolean") {
    return { ok: false, message: "Dữ liệu không hợp lệ." }
  }
  const result = await setCourtActive(id as string, isActive, admin.id)
  if (!result.ok) return { ok: false, message: result.message }
  updateTag(COURTS_TAG)
  const warning =
    !isActive && result.upcomingBookings > 0
      ? ` Sân còn ${result.upcomingBookings} đơn sắp tới vẫn giữ nguyên, hãy liên hệ khách nếu cần.`
      : ""
  return {
    ok: true,
    message: (isActive ? "Sân đã hiện lại cho khách đặt." : "Đã ẩn sân.") + warning,
  }
}

export async function deleteCourtAction(id: unknown): Promise<ActionResult> {
  const admin = await requireAdminAction()
  if (!admin) return NOT_ADMIN
  if (!idSchema.safeParse(id).success) return { ok: false, message: "Sân không hợp lệ." }
  const result = await deleteCourt(id as string, admin.id)
  if (!result.ok) return { ok: false, code: result.code, message: result.message }
  await deleteImages(result.images.map((url) => pathOfPublicUrl(url)).filter((p) => p !== null))
  updateTag(COURTS_TAG)
  return { ok: true, message: "Đã xóa sân." }
}

// ---- Ảnh ----

const STORAGE_MISSING: ActionResult<never> = {
  ok: false,
  code: "storage_not_configured",
  message:
    "Chưa cấu hình Supabase Storage (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY). Xem docs/DEPLOY.md.",
}

/** Bước 1: tạo link tải lên có chữ ký cho một ảnh mới. */
export async function createImageUploadAction(
  courtId: unknown,
  file: { type: string; size: number }
): Promise<ActionResult<{ path: string; uploadUrl: string }>> {
  const admin = await requireAdminAction()
  if (!admin) return NOT_ADMIN
  if (!idSchema.safeParse(courtId).success) return { ok: false, message: "Sân không hợp lệ." }
  if (!(file?.type in IMAGE_TYPES)) {
    return { ok: false, message: "Chỉ nhận ảnh JPG, PNG hoặc WebP." }
  }
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    return { ok: false, message: "Ảnh tối đa 5 MB." }
  }
  const court = await getAdminCourt(courtId as string)
  if (!court) return { ok: false, message: "Không tìm thấy sân." }
  if (court.images.length >= MAX_IMAGES_PER_COURT) {
    return { ok: false, message: `Mỗi sân tối đa ${MAX_IMAGES_PER_COURT} ảnh.` }
  }
  try {
    const upload = await createImageUpload(court.id, file.type as ImageType)
    return { ok: true, data: upload }
  } catch (error) {
    if (error instanceof StorageNotConfigured) return STORAGE_MISSING
    console.error("[storage] không tạo được link tải ảnh", error)
    return { ok: false, message: "Không tạo được link tải ảnh, vui lòng thử lại." }
  }
}

/** Bước 2: trình duyệt đã tải xong, lưu URL công khai vào sân. */
export async function attachCourtImageAction(
  courtId: unknown,
  path: unknown
): Promise<ActionResult> {
  const admin = await requireAdminAction()
  if (!admin) return NOT_ADMIN
  if (!idSchema.safeParse(courtId).success || typeof path !== "string") {
    return { ok: false, message: "Dữ liệu không hợp lệ." }
  }
  if (!isCourtImagePath(courtId as string, path)) {
    return { ok: false, message: "Đường dẫn ảnh không hợp lệ." }
  }
  const court = await getAdminCourt(courtId as string)
  if (!court) return { ok: false, message: "Không tìm thấy sân." }
  try {
    if (!(await imageExists(path))) {
      return { ok: false, message: "Ảnh chưa được tải lên xong, vui lòng thử lại." }
    }
    const url = publicImageUrl(path)
    if (!court.images.includes(url)) {
      if (court.images.length >= MAX_IMAGES_PER_COURT) {
        await deleteImages([path])
        return { ok: false, message: `Mỗi sân tối đa ${MAX_IMAGES_PER_COURT} ảnh.` }
      }
      await setCourtImages(court.id, [...court.images, url], admin.id, "court.image_add")
    }
  } catch (error) {
    if (error instanceof StorageNotConfigured) return STORAGE_MISSING
    throw error
  }
  updateTag(COURTS_TAG)
  return { ok: true, message: "Đã thêm ảnh." }
}

export async function removeCourtImageAction(
  courtId: unknown,
  url: unknown
): Promise<ActionResult> {
  const admin = await requireAdminAction()
  if (!admin) return NOT_ADMIN
  if (!idSchema.safeParse(courtId).success || typeof url !== "string") {
    return { ok: false, message: "Dữ liệu không hợp lệ." }
  }
  const court = await getAdminCourt(courtId as string)
  if (!court || !court.images.includes(url)) return { ok: false, message: "Không tìm thấy ảnh." }
  await setCourtImages(
    court.id,
    court.images.filter((u) => u !== url),
    admin.id,
    "court.image_remove"
  )
  const path = pathOfPublicUrl(url)
  // Chỉ xóa file do chính hệ thống tải lên (ảnh mẫu từ seed có thể là URL ngoài).
  if (path && isCourtImagePath(court.id, path)) await deleteImages([path])
  updateTag(COURTS_TAG)
  return { ok: true, message: "Đã xóa ảnh." }
}

export async function setCoverImageAction(courtId: unknown, url: unknown): Promise<ActionResult> {
  const admin = await requireAdminAction()
  if (!admin) return NOT_ADMIN
  if (!idSchema.safeParse(courtId).success || typeof url !== "string") {
    return { ok: false, message: "Dữ liệu không hợp lệ." }
  }
  const court = await getAdminCourt(courtId as string)
  if (!court || !court.images.includes(url)) return { ok: false, message: "Không tìm thấy ảnh." }
  await setCourtImages(
    court.id,
    [url, ...court.images.filter((u) => u !== url)],
    admin.id,
    "court.image_cover"
  )
  updateTag(COURTS_TAG)
  return { ok: true, message: "Đã đặt làm ảnh bìa." }
}
