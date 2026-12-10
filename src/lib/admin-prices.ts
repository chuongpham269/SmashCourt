// Quản lý bảng giá cho admin: giá chung theo môn và giá riêng theo sân. Mọi thao tác ghi AuditLog.
import "server-only"

import type { Prisma } from "@/generated/prisma/client"
import { writeAuditLog } from "@/lib/audit"
import { db } from "@/lib/db"
import type { SportCode } from "@/lib/sports"

export type PriceRuleData = {
  sport: SportCode
  courtId: string | null
  dayType: "WEEKDAY" | "WEEKEND" | "HOLIDAY"
  start: number
  end: number
  pricePerHour: number
}

const toRow = (d: PriceRuleData) => ({
  sport: d.sport,
  courtId: d.courtId,
  dayType: d.dayType,
  startMinute: d.start,
  endMinute: d.end,
  pricePerHour: d.pricePerHour,
})

const snapshot = (r: ReturnType<typeof toRow>): Prisma.InputJsonValue => ({ ...r })

export async function listPriceRules(sport: SportCode) {
  return db.priceRule.findMany({
    where: { sport },
    orderBy: [{ dayType: "asc" }, { startMinute: "asc" }],
  })
}

type Result = { ok: true; id: string } | { ok: false; message: string }

async function checkCourt(data: PriceRuleData): Promise<string | null> {
  if (!data.courtId) return null
  const court = await db.court.findUnique({ where: { id: data.courtId }, select: { sport: true } })
  if (!court) return "Không tìm thấy sân."
  if (court.sport !== data.sport) return "Sân không thuộc môn này."
  return null
}

export async function createPriceRule(data: PriceRuleData, actorId: string): Promise<Result> {
  const problem = await checkCourt(data)
  if (problem) return { ok: false, message: problem }
  const rule = await db.priceRule.create({ data: toRow(data) })
  await writeAuditLog({
    actorId,
    action: "price_rule.create",
    entityType: "price_rule",
    entityId: rule.id,
    after: snapshot(toRow(data)),
  })
  return { ok: true, id: rule.id }
}

export async function updatePriceRule(
  id: string,
  data: PriceRuleData,
  actorId: string
): Promise<Result> {
  const before = await db.priceRule.findUnique({ where: { id } })
  if (!before) return { ok: false, message: "Không tìm thấy khung giá." }
  // Không cho chuyển khung giá sang môn/sân khác: xóa và tạo mới cho rõ ràng.
  if (before.sport !== data.sport || before.courtId !== data.courtId) {
    return { ok: false, message: "Không đổi được môn hoặc sân của khung giá." }
  }
  await db.priceRule.update({ where: { id }, data: toRow(data) })
  await writeAuditLog({
    actorId,
    action: "price_rule.update",
    entityType: "price_rule",
    entityId: id,
    before: snapshot({
      sport: before.sport,
      courtId: before.courtId,
      dayType: before.dayType,
      startMinute: before.startMinute,
      endMinute: before.endMinute,
      pricePerHour: before.pricePerHour,
    }),
    after: snapshot(toRow(data)),
  })
  return { ok: true, id }
}

export async function deletePriceRule(id: string, actorId: string): Promise<Result> {
  const before = await db.priceRule.findUnique({ where: { id } })
  if (!before) return { ok: false, message: "Không tìm thấy khung giá." }
  await db.priceRule.delete({ where: { id } })
  await writeAuditLog({
    actorId,
    action: "price_rule.delete",
    entityType: "price_rule",
    entityId: id,
    before: snapshot({
      sport: before.sport,
      courtId: before.courtId,
      dayType: before.dayType,
      startMinute: before.startMinute,
      endMinute: before.endMinute,
      pricePerHour: before.pricePerHour,
    }),
  })
  return { ok: true, id }
}
