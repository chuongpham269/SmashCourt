// Ngày lễ (giá ngày lễ được áp dụng cho các ngày này). Mọi thao tác ghi AuditLog.
import "server-only"

import { dateColumnValue, dateKeyOfColumn } from "@/lib/admin-shared"
import { writeAuditLog } from "@/lib/audit"
import { db } from "@/lib/db"

type Result = { ok: true } | { ok: false; message: string; field?: string }

const DUPLICATE: Result = { ok: false, message: "Ngày này đã có trong danh sách.", field: "date" }

function isUniqueViolation(error: unknown): boolean {
  const e = error as {
    code?: string
    meta?: { driverAdapterError?: { cause?: { code?: string } } }
  }
  return e?.code === "P2002" || e?.meta?.driverAdapterError?.cause?.code === "23505"
}

export async function listHolidays() {
  const rows = await db.holiday.findMany({ orderBy: { date: "asc" } })
  return rows.map((h) => ({ id: h.id, dateKey: dateKeyOfColumn(h.date), name: h.name }))
}

export async function createHoliday(
  data: { date: string; name: string },
  actorId: string
): Promise<Result> {
  try {
    const h = await db.holiday.create({
      data: { date: dateColumnValue(data.date), name: data.name },
    })
    await writeAuditLog({
      actorId,
      action: "holiday.create",
      entityType: "holiday",
      entityId: h.id,
      after: data,
    })
    return { ok: true }
  } catch (error) {
    if (isUniqueViolation(error)) return DUPLICATE
    throw error
  }
}

export async function updateHoliday(
  id: string,
  data: { date: string; name: string },
  actorId: string
): Promise<Result> {
  const before = await db.holiday.findUnique({ where: { id } })
  if (!before) return { ok: false, message: "Không tìm thấy ngày lễ." }
  try {
    await db.holiday.update({
      where: { id },
      data: { date: dateColumnValue(data.date), name: data.name },
    })
  } catch (error) {
    if (isUniqueViolation(error)) return DUPLICATE
    throw error
  }
  await writeAuditLog({
    actorId,
    action: "holiday.update",
    entityType: "holiday",
    entityId: id,
    before: { date: dateKeyOfColumn(before.date), name: before.name },
    after: data,
  })
  return { ok: true }
}

export async function deleteHoliday(id: string, actorId: string): Promise<Result> {
  const before = await db.holiday.findUnique({ where: { id } })
  if (!before) return { ok: false, message: "Không tìm thấy ngày lễ." }
  await db.holiday.delete({ where: { id } })
  await writeAuditLog({
    actorId,
    action: "holiday.delete",
    entityType: "holiday",
    entityId: id,
    before: { date: dateKeyOfColumn(before.date), name: before.name },
  })
  return { ok: true }
}
