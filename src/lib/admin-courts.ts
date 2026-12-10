// Quản lý sân cho admin: thêm, sửa, ẩn/hiện, xóa (chỉ khi chưa có đơn), ảnh. Mọi thao tác ghi AuditLog.
import "server-only"

import type { Prisma } from "@/generated/prisma/client"
import { writeAuditLog } from "@/lib/audit"
import { db } from "@/lib/db"
import type { CourtData } from "@/lib/validations/admin"

export type CourtMutationResult =
  { ok: true; id: string } | { ok: false; code: string; message: string; field?: string }

const DUPLICATE: CourtMutationResult = {
  ok: false,
  code: "duplicate",
  message: "Đã có sân cùng tên trong môn này.",
  field: "name",
}

function isUniqueViolation(error: unknown): boolean {
  const e = error as {
    code?: string
    meta?: { driverAdapterError?: { cause?: { code?: string } } }
  }
  return e?.code === "P2002" || e?.meta?.driverAdapterError?.cause?.code === "23505"
}

const snapshot = (c: {
  name: string
  sport: string
  surface: string
  indoor: boolean
  description: string
  amenities: string[]
  sortOrder: number
  isActive: boolean
}): Prisma.InputJsonValue => ({
  name: c.name,
  sport: c.sport,
  surface: c.surface,
  indoor: c.indoor,
  description: c.description,
  amenities: c.amenities,
  sortOrder: c.sortOrder,
  isActive: c.isActive,
})

/** Danh sách sân cho trang admin, kèm số đơn để biết sân nào xóa được. */
export async function listAdminCourts() {
  const courts = await db.court.findMany({
    orderBy: [{ sport: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { bookings: true, priceRules: true } } },
  })
  return courts
}

export async function getAdminCourt(id: string) {
  return db.court.findUnique({
    where: { id },
    include: { _count: { select: { bookings: true } } },
  })
}

export async function createCourt(data: CourtData, actorId: string): Promise<CourtMutationResult> {
  try {
    const court = await db.court.create({ data })
    await writeAuditLog({
      actorId,
      action: "court.create",
      entityType: "court",
      entityId: court.id,
      after: snapshot(court),
    })
    return { ok: true, id: court.id }
  } catch (error) {
    if (isUniqueViolation(error)) return DUPLICATE
    throw error
  }
}

export async function updateCourt(
  id: string,
  data: CourtData,
  actorId: string
): Promise<CourtMutationResult> {
  const before = await getAdminCourt(id)
  if (!before) return { ok: false, code: "not_found", message: "Không tìm thấy sân." }
  // Đổi môn của sân đã có đơn sẽ làm sai giá và lịch sử, nên không cho đổi.
  if (data.sport !== before.sport && before._count.bookings > 0) {
    return {
      ok: false,
      code: "sport_locked",
      message: "Sân đã có đơn đặt nên không đổi được môn. Hãy tạo sân mới.",
      field: "sport",
    }
  }
  try {
    const after = await db.court.update({ where: { id }, data })
    await writeAuditLog({
      actorId,
      action: "court.update",
      entityType: "court",
      entityId: id,
      before: snapshot(before),
      after: snapshot(after),
    })
    return { ok: true, id }
  } catch (error) {
    if (isUniqueViolation(error)) return DUPLICATE
    throw error
  }
}

/** Ẩn/hiện sân. Trả về số đơn sắp tới còn hiệu lực để admin biết cần xử lý. */
export async function setCourtActive(
  id: string,
  isActive: boolean,
  actorId: string,
  now: Date = new Date()
): Promise<{ ok: true; upcomingBookings: number } | { ok: false; message: string }> {
  const court = await db.court.findUnique({ where: { id }, select: { isActive: true } })
  if (!court) return { ok: false, message: "Không tìm thấy sân." }
  if (court.isActive !== isActive) {
    await db.court.update({ where: { id }, data: { isActive } })
    await writeAuditLog({
      actorId,
      action: isActive ? "court.show" : "court.hide",
      entityType: "court",
      entityId: id,
      before: { isActive: court.isActive },
      after: { isActive },
    })
  }
  const upcomingBookings = await db.booking.count({
    where: {
      courtId: id,
      endAt: { gt: now },
      OR: [{ status: "CONFIRMED" }, { status: "PENDING_PAYMENT", expiresAt: { gt: now } }],
    },
  })
  return { ok: true, upcomingBookings }
}

/** Xóa hẳn sân: chỉ khi sân chưa từng có đơn (đơn cũ cần giữ cho lịch sử, báo cáo). */
export async function deleteCourt(
  id: string,
  actorId: string
): Promise<{ ok: true; images: string[] } | { ok: false; code: string; message: string }> {
  return db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM courts WHERE id = ${id}::uuid FOR UPDATE`
    if (rows.length === 0) return { ok: false, code: "not_found", message: "Không tìm thấy sân." }
    const court = await tx.court.findUniqueOrThrow({ where: { id } })
    const [bookings, reviews] = await Promise.all([
      tx.booking.count({ where: { courtId: id } }),
      tx.review.count({ where: { courtId: id } }),
    ])
    if (bookings > 0 || reviews > 0) {
      return {
        ok: false,
        code: "has_bookings",
        message: `Sân đã có ${bookings} đơn đặt nên không xóa được. Hãy ẩn sân thay vì xóa.`,
      }
    }
    // Giá riêng và lịch khóa của sân bị xóa theo (onDelete: Cascade).
    await tx.court.delete({ where: { id } })
    await tx.auditLog.create({
      data: {
        actorId,
        action: "court.delete",
        entityType: "court",
        entityId: id,
        before: snapshot(court),
      },
    })
    return { ok: true, images: court.images }
  })
}

/** Cập nhật danh sách ảnh (thêm, xóa, đổi ảnh bìa) và ghi nhật ký. */
export async function setCourtImages(
  id: string,
  images: string[],
  actorId: string,
  action: "court.image_add" | "court.image_remove" | "court.image_cover"
): Promise<boolean> {
  const court = await db.court.findUnique({ where: { id }, select: { images: true } })
  if (!court) return false
  await db.court.update({ where: { id }, data: { images } })
  await writeAuditLog({
    actorId,
    action,
    entityType: "court",
    entityId: id,
    before: { images: court.images },
    after: { images },
  })
  return true
}
