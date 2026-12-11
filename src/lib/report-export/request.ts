// Dùng chung cho 2 route xuất file: kiểm tra quyền admin, đọc bộ lọc, lấy báo cáo.
import "server-only"

import { parseReportParams } from "@/lib/report-params"
import { getReport, type Report } from "@/lib/reports"
import { getCurrentUser } from "@/lib/session"
import { formatVnDate, formatVnTime, toVnDateKey } from "@/lib/time"

export async function loadReportForExport(
  request: Request
): Promise<{ report: Report; fileBase: string; generatedAt: string; now: Date } | null> {
  const user = await getCurrentUser()
  if (user?.role !== "ADMIN") return null
  const now = new Date()
  const raw = Object.fromEntries(new URL(request.url).searchParams)
  const filter = parseReportParams(raw, toVnDateKey(now))
  const report = await getReport({ from: filter.from, to: filter.to, sport: filter.sport })
  const fileBase = `bao-cao-smashcourt_${filter.from}_${filter.to}${filter.sportSlug ? `_${filter.sportSlug}` : ""}`
  return { report, fileBase, generatedAt: `${formatVnTime(now)} ${formatVnDate(now)}`, now }
}

export function attachment(body: Buffer, filename: string, contentType: string): Response {
  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": contentType,
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  })
}

export const notFound = () => new Response("Not found", { status: 404 })
