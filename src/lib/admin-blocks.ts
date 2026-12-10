// Khóa sân theo khoảng thời gian (bảo trì, sự kiện). Trong thời gian khóa khách không đặt mới được.
// Nếu khoảng khóa trùng đơn còn hiệu lực, lần gọi đầu chỉ trả về danh sách đơn để admin xem;
// admin xác nhận thì mới khóa (đơn giữ nguyên, admin tự liên hệ hoặc hủy/hoàn tiền ở bước 15).
import "server-only"

import { writeAuditLog } from "@/lib/audit"
import { db } from "@/lib/db"

export const MAX_BLOCK_DAYS = 90

export type BlockConflict = {
  id: string
  code: string
  courtId: string
  courtName: string
  startAt: Date
  endAt: Date
  status: "CONFIRMED" | "PENDING_PAYMENT"
  customerName: string
  customerPhone: string | null
}

export type CreateBlocksResult =
  | { ok: true; count: number; conflicts: BlockConflict[] }
  | { ok: false; code: "conflicts"; conflicts: BlockConflict[] }
  | { ok: false; code: "invalid"; message: string }

/** Đơn còn hiệu lực (đã xác nhận, hoặc chờ thanh toán còn hạn) giao với khoảng khóa. */
async function findConflicts(
  client: Pick<typeof db, "booking">,
  courtIds: string[],
  startAt: Date,
  endAt: Date,
  now: Date
): Promise<BlockConflict[]> {
  const rows = await client.booking.findMany({
    where: {
      courtId: { in: courtIds },
      startAt: { lt: endAt },
      endAt: { gt: startAt },
      OR: [{ status: "CONFIRMED" }, { status: "PENDING_PAYMENT", expiresAt: { gt: now } }],
    },
    orderBy: { startAt: "asc" },
    select: {
      id: true,
      code: true,
      courtId: true,
      startAt: true,
      endAt: true,
      status: true,
      guestName: true,
      guestPhone: true,
      court: { select: { name: true } },
      user: { select: { name: true, phone: true } },
    },
  })
  return rows.map((b) => ({
    id: b.id,
    code: b.code,
    courtId: b.courtId,
    courtName: b.court.name,
    startAt: b.startAt,
    endAt: b.endAt,
    status: b.status as BlockConflict["status"],
    customerName: b.user?.name ?? b.guestName ?? "Khách",
    customerPhone: b.user?.phone ?? b.guestPhone ?? null,
  }))
}

export async function createCourtBlocks(
  input: {
    courtIds: string[]
    startAt: Date
    endAt: Date
    reason: string
    confirmConflicts: boolean
  },
  actorId: string,
  now: Date = new Date()
): Promise<CreateBlocksResult> {
  const { startAt, endAt, reason } = input
  const courtIds = [...new Set(input.courtIds)].sort()
  if (endAt <= startAt) {
    return { ok: false, code: "invalid", message: "Thời điểm kết thúc phải sau thời điểm bắt đầu." }
  }
  if (endAt <= now) {
    return { ok: false, code: "invalid", message: "Khoảng khóa đã qua, không cần khóa." }
  }
  if (endAt.getTime() - startAt.getTime() > MAX_BLOCK_DAYS * 86_400_000) {
    return { ok: false, code: "invalid", message: `Mỗi lần khóa tối đa ${MAX_BLOCK_DAYS} ngày.` }
  }

  return db.$transaction(async (tx) => {
    // Khóa các dòng sân (theo thứ tự id) để không có đơn mới chen vào giữa lúc kiểm tra và lúc khóa.
    const courts = await tx.$queryRaw<{ id: string; name: string }[]>`
      SELECT id, name FROM courts WHERE id = ANY(${courtIds}::uuid[]) ORDER BY id FOR UPDATE`
    if (courts.length !== courtIds.length) {
      return { ok: false, code: "invalid", message: "Có sân không tồn tại." } as const
    }
    const conflicts = await findConflicts(tx, courtIds, startAt, endAt, now)
    if (conflicts.length > 0 && !input.confirmConflicts) {
      return { ok: false, code: "conflicts", conflicts } as const
    }
    for (const courtId of courtIds) {
      const block = await tx.courtBlock.create({
        data: { courtId, startAt, endAt, reason, createdById: actorId },
      })
      await tx.auditLog.create({
        data: {
          actorId,
          action: "court_block.create",
          entityType: "court_block",
          entityId: block.id,
          after: {
            courtId,
            courtName: courts.find((c) => c.id === courtId)?.name ?? "",
            startAt: startAt.toISOString(),
            endAt: endAt.toISOString(),
            reason,
            conflictingBookings: conflicts.filter((c) => c.courtId === courtId).map((c) => c.code),
          },
        },
      })
    }
    return { ok: true, count: courtIds.length, conflicts } as const
  })
}

export async function listCourtBlocks(now: Date, includePast: boolean) {
  return db.courtBlock.findMany({
    where: includePast ? {} : { endAt: { gt: now } },
    orderBy: { startAt: includePast ? "desc" : "asc" },
    take: 200,
    include: {
      court: { select: { name: true, sport: true } },
      createdBy: { select: { name: true } },
    },
  })
}

/** Gỡ khóa sân. */
export async function deleteCourtBlock(
  id: string,
  actorId: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  const block = await db.courtBlock.findUnique({
    where: { id },
    include: { court: { select: { name: true } } },
  })
  if (!block) return { ok: false, message: "Không tìm thấy lịch khóa." }
  await db.courtBlock.delete({ where: { id } })
  await writeAuditLog({
    actorId,
    action: "court_block.delete",
    entityType: "court_block",
    entityId: id,
    before: {
      courtId: block.courtId,
      courtName: block.court.name,
      startAt: block.startAt.toISOString(),
      endAt: block.endAt.toISOString(),
      reason: block.reason,
    },
  })
  return { ok: true }
}
