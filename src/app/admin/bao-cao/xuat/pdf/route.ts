// Tải báo cáo dạng PDF. Chỉ admin; người khác nhận 404 như trang /admin.
import { reportToPdf } from "@/lib/report-export/pdf"
import { attachment, loadReportForExport, notFound } from "@/lib/report-export/request"

export async function GET(request: Request) {
  const data = await loadReportForExport(request)
  if (!data) return notFound()
  const file = await reportToPdf(data.report, data.generatedAt)
  return attachment(file, `${data.fileBase}.pdf`, "application/pdf")
}
