import "server-only"

import type { Prisma } from "@/generated/prisma/client"
import { db } from "@/lib/db"

export type AuditEntry = {
  /** Null khi do hệ thống thực hiện. */
  actorId: string | null
  /** Ví dụ "user.register", "booking.cancel". */
  action: string
  entityType: string
  entityId: string
  before?: Prisma.InputJsonValue
  after?: Prisma.InputJsonValue
}

type AuditClient = Pick<typeof db, "auditLog">

/**
 * Ghi nhật ký thao tác (docs/SPEC.md mục 3.7). Truyền `tx` khi đang trong transaction để nhật ký
 * chỉ được lưu nếu thao tác chính thành công.
 */
export async function writeAuditLog(entry: AuditEntry, tx: AuditClient = db): Promise<void> {
  await tx.auditLog.create({ data: entry })
}
