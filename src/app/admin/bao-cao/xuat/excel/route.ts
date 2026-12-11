// Tải báo cáo dạng Excel (.xlsx). Chỉ admin; người khác nhận 404 như trang /admin.
import { reportToExcel } from "@/lib/report-export/excel"
import { attachment, loadReportForExport, notFound } from "@/lib/report-export/request"

export async function GET(request: Request) {
  const data = await loadReportForExport(request)
  if (!data) return notFound()
  const file = await reportToExcel(data.report, data.now)
  return attachment(
    file,
    `${data.fileBase}.xlsx`,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  )
}
