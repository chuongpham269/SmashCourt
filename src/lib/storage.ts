// Lưu ảnh sân trên Supabase Storage (bucket công khai). CHỈ chạy ở server: dùng service role key.
//
// Luồng tải ảnh: server tạo link tải lên có chữ ký (hết hạn sau 2 giờ, chỉ cho đúng một đường
// dẫn), trình duyệt PUT file thẳng lên Supabase, rồi báo server lưu URL công khai vào sân.
// Nhờ vậy file không đi qua server (tránh giới hạn dung lượng request của Vercel).
import "server-only"

import { randomUUID } from "node:crypto"

import { createClient, type SupabaseClient } from "@supabase/supabase-js"

export const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const
export type ImageType = keyof typeof IMAGE_TYPES
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const MAX_IMAGES_PER_COURT = 8

export class StorageNotConfigured extends Error {
  constructor() {
    super("Chưa cấu hình NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY")
    this.name = "StorageNotConfigured"
  }
}

export function storageBucket(env: Record<string, string | undefined> = process.env): string {
  return env.SUPABASE_STORAGE_BUCKET || "court-images"
}

function adminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new StorageNotConfigured()
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

/** Tiền tố URL công khai của bucket, ví dụ https://x.supabase.co/storage/v1/object/public/court-images/ */
export function publicUrlPrefix(
  env: Record<string, string | undefined> = process.env
): string | null {
  const url = env.NEXT_PUBLIC_SUPABASE_URL
  if (!url) return null
  return `${url.replace(/\/$/, "")}/storage/v1/object/public/${storageBucket(env)}/`
}

/** Đường dẫn trong bucket cho ảnh mới của một sân. */
export function newImagePath(courtId: string, type: ImageType): string {
  return `courts/${courtId}/${randomUUID()}.${IMAGE_TYPES[type]}`
}

/** Đường dẫn hợp lệ do chính server tạo cho sân này (chặn lưu URL tùy ý vào sân). */
export function isCourtImagePath(courtId: string, path: string): boolean {
  const escaped = courtId.replace(/[-]/g, "\\-")
  return new RegExp(`^courts/${escaped}/[0-9a-f-]{36}\\.(jpg|png|webp)$`).test(path)
}

/** Đường dẫn trong bucket của một URL công khai thuộc bucket này; URL khác trả về null. */
export function pathOfPublicUrl(
  url: string,
  env: Record<string, string | undefined> = process.env
): string | null {
  const prefix = publicUrlPrefix(env)
  return prefix && url.startsWith(prefix) ? url.slice(prefix.length) : null
}

async function ensureBucket(client: SupabaseClient): Promise<void> {
  const bucket = storageBucket()
  const { data } = await client.storage.getBucket(bucket)
  if (data) return
  const { error } = await client.storage.createBucket(bucket, {
    public: true,
    fileSizeLimit: MAX_IMAGE_BYTES,
    allowedMimeTypes: Object.keys(IMAGE_TYPES),
  })
  // Có thể đã được tạo đồng thời bởi request khác.
  if (error && !/already exists/i.test(error.message)) throw error
}

/** Tạo link tải lên có chữ ký cho một ảnh mới của sân. */
export async function createImageUpload(
  courtId: string,
  type: ImageType
): Promise<{ path: string; uploadUrl: string }> {
  const client = adminClient()
  await ensureBucket(client)
  const path = newImagePath(courtId, type)
  const { data, error } = await client.storage.from(storageBucket()).createSignedUploadUrl(path)
  if (error || !data) throw error ?? new Error("Không tạo được link tải ảnh")
  return { path, uploadUrl: data.signedUrl }
}

/** Ảnh đã thực sự có trên Storage chưa (trình duyệt tải lên xong mới lưu vào sân). */
export async function imageExists(path: string): Promise<boolean> {
  const client = adminClient()
  const slash = path.lastIndexOf("/")
  const { data } = await client.storage
    .from(storageBucket())
    .list(path.slice(0, slash), { search: path.slice(slash + 1), limit: 1 })
  return Boolean(data?.some((f) => f.name === path.slice(slash + 1)))
}

export function publicImageUrl(path: string): string {
  const prefix = publicUrlPrefix()
  if (!prefix) throw new StorageNotConfigured()
  return prefix + path
}

/** Xóa ảnh trên Storage; lỗi chỉ ghi log (ảnh mồ côi không ảnh hưởng nghiệp vụ). */
export async function deleteImages(paths: string[]): Promise<void> {
  if (paths.length === 0) return
  try {
    const { error } = await adminClient().storage.from(storageBucket()).remove(paths)
    if (error) console.error("[storage] không xóa được ảnh", error.message)
  } catch (error) {
    console.error("[storage] không xóa được ảnh", error)
  }
}
