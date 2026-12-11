// Xuất báo cáo ra Excel: mỗi nhóm chỉ số một sheet. Số lưu dạng số (không phải chữ) để Excel tính tiếp.
import "server-only"

import ExcelJS from "exceljs"

import type { Report } from "@/lib/reports"
import { DOW_LABELS, DOW_ORDER, fullDate, HOURS, monthLabel } from "@/lib/report-format"
import { sportByCode } from "@/lib/sports"

const VND = '#,##0 "₫"'
const PCT = "0.0%"

function addSheet(
  wb: ExcelJS.Workbook,
  name: string,
  columns: { header: string; key: string; width: number; numFmt?: string }[],
  rows: Record<string, unknown>[]
) {
  const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] })
  ws.columns = columns.map(({ header, key, width }) => ({ header, key, width }))
  ws.addRows(rows)
  columns.forEach((c, i) => {
    if (c.numFmt) ws.getColumn(i + 1).numFmt = c.numFmt
  })
  const header = ws.getRow(1)
  header.font = { bold: true, color: { argb: "FFFFFFFF" } }
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF15803D" } }
  return ws
}

export async function reportToExcel(report: Report, generatedAt: Date): Promise<Buffer> {
  const wb = new ExcelJS.Workbook()
  wb.creator = "SmashCourt"
  wb.created = generatedAt
  const { scope, summary } = report
  const sportName = scope.sport ? sportByCode(scope.sport).name : "Tất cả môn"

  addSheet(
    wb,
    "Tổng quan",
    [
      { header: "Chỉ số", key: "label", width: 34 },
      { header: "Giá trị", key: "value", width: 22 },
    ],
    [
      { label: "Từ ngày", value: fullDate(scope.from) },
      { label: "Đến ngày", value: fullDate(scope.to) },
      { label: "Môn", value: sportName },
      { label: "Doanh thu (₫, đơn đã xác nhận)", value: summary.revenue },
      { label: "Số đơn", value: summary.bookings },
      { label: "Giờ đã đặt", value: summary.hours },
      { label: "Tỉ lệ lấp đầy", value: summary.occupancy ?? "–" },
      { label: "Số khách", value: summary.customers },
      { label: "Đã hoàn tiền (₫, không tính doanh thu)", value: summary.refunded },
      { label: "Đang chờ hoàn (₫, không tính doanh thu)", value: summary.refundPending },
    ]
  )
  // Định dạng từng ô ở sheet tổng quan (mỗi dòng một kiểu số).
  const overview = wb.getWorksheet("Tổng quan")!
  for (const row of [5, 10, 11]) overview.getCell(`B${row}`).numFmt = VND
  overview.getCell("B8").numFmt = PCT

  addSheet(
    wb,
    "Doanh thu theo ngày",
    [
      { header: "Ngày", key: "date", width: 14 },
      { header: "Số đơn", key: "bookings", width: 10 },
      { header: "Giờ đã đặt", key: "hours", width: 12 },
      { header: "Doanh thu", key: "revenue", width: 18, numFmt: VND },
    ],
    report.byDay.map((d) => ({ ...d, date: fullDate(d.date) }))
  )

  addSheet(
    wb,
    "Doanh thu theo tháng",
    [
      { header: "Tháng", key: "month", width: 14 },
      { header: "Số đơn", key: "bookings", width: 10 },
      { header: "Doanh thu", key: "revenue", width: 18, numFmt: VND },
    ],
    report.byMonth.map((m) => ({ ...m, month: monthLabel(m.month) }))
  )

  const occupancyColumns = (first: { header: string; key: string; width: number }[]) => [
    ...first,
    { header: "Giờ đã đặt", key: "bookedHours", width: 12 },
    { header: "Giờ có thể đặt", key: "availableHours", width: 15 },
    { header: "Giờ khóa", key: "blockedHours", width: 10 },
    { header: "Tỉ lệ lấp đầy", key: "rate", width: 14, numFmt: PCT },
  ]
  addSheet(
    wb,
    "Lấp đầy theo sân",
    occupancyColumns([
      { header: "Sân", key: "courtName", width: 16 },
      { header: "Môn", key: "sportName", width: 12 },
    ]),
    report.courts.map((c) => ({ ...c, sportName: sportByCode(c.sport).name }))
  )
  addSheet(
    wb,
    "Lấp đầy theo môn",
    occupancyColumns([
      { header: "Môn", key: "sportName", width: 12 },
      { header: "Số sân", key: "courts", width: 8 },
    ]),
    report.sports.map((s) => ({ ...s, sportName: sportByCode(s.sport).name }))
  )

  const heat = addSheet(
    wb,
    "Giờ cao điểm",
    [
      { header: "Thứ", key: "dow", width: 8 },
      ...HOURS.map((h) => ({ header: `${h}h`, key: `h${h}`, width: 6 })),
    ],
    DOW_ORDER.map((dow) => {
      const row: Record<string, unknown> = { dow: DOW_LABELS[dow] }
      for (const h of HOURS) {
        row[`h${h}`] = report.heatmap.find((c) => c.dow === dow && c.hour === h)?.hours ?? 0
      }
      return row
    })
  )
  heat.addRow([])
  heat.addRow(["Số giờ đã đặt (đơn đã xác nhận) theo thứ trong tuần và giờ bắt đầu."])

  addSheet(
    wb,
    "Khách thân thiết",
    [
      { header: "#", key: "rank", width: 5 },
      { header: "Khách", key: "name", width: 26 },
      { header: "Loại", key: "type", width: 12 },
      { header: "Email", key: "email", width: 28 },
      { header: "Điện thoại", key: "phone", width: 14 },
      { header: "Số lượt", key: "bookings", width: 9 },
      { header: "Giờ chơi", key: "hours", width: 10 },
      { header: "Tổng chi", key: "spent", width: 16, numFmt: VND },
    ],
    report.topCustomers.map((c, i) => ({
      ...c,
      rank: i + 1,
      type: c.guest ? "Khách lẻ" : "Tài khoản",
      email: c.email ?? "",
      phone: c.phone ?? "",
    }))
  )

  return Buffer.from(await wb.xlsx.writeBuffer())
}
