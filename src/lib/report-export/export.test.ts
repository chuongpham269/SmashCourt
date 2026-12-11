// @vitest-environment node
import ExcelJS from "exceljs"
import { describe, expect, it } from "vitest"

import type { Report } from "@/lib/reports"

import { reportToExcel } from "./excel"
import { reportToPdf } from "./pdf"

const report: Report = {
  scope: { from: "2026-12-01", to: "2026-12-02", sport: null },
  summary: {
    revenue: 430_000,
    bookings: 3,
    hours: 4.5,
    occupancy: 0.0818,
    customers: 2,
    refunded: 100_000,
    refundPending: 0,
  },
  byDay: [
    { date: "2026-12-01", revenue: 350_000, bookings: 2, hours: 3.5 },
    { date: "2026-12-02", revenue: 80_000, bookings: 1, hours: 1 },
  ],
  byMonth: [{ month: "2026-12", revenue: 430_000, bookings: 3 }],
  courts: [
    {
      courtId: "a",
      courtName: "Sân 1",
      sport: "BADMINTON",
      bookedHours: 2.5,
      availableHours: 25,
      blockedHours: 5,
      rate: 0.1,
    },
  ],
  sports: [
    {
      sport: "BADMINTON",
      courts: 1,
      bookedHours: 2.5,
      availableHours: 25,
      blockedHours: 5,
      rate: 0.1,
    },
  ],
  heatmap: [{ dow: 1, hour: 18, hours: 2 }],
  topCustomers: [
    {
      key: "u1",
      name: "Nguyễn Văn Ấn",
      email: "a@example.com",
      phone: null,
      guest: false,
      bookings: 2,
      hours: 2.5,
      spent: 230_000,
    },
  ],
}

describe("xuất Excel", () => {
  it("mỗi nhóm chỉ số một sheet, số lưu dạng số", async () => {
    const buffer = await reportToExcel(report, new Date("2026-12-03T00:00:00Z"))
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(buffer as unknown as ArrayBuffer)
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Tổng quan",
      "Doanh thu theo ngày",
      "Doanh thu theo tháng",
      "Lấp đầy theo sân",
      "Lấp đầy theo môn",
      "Giờ cao điểm",
      "Khách thân thiết",
    ])
    expect(wb.getWorksheet("Tổng quan")!.getCell("B5").value).toBe(430_000)
    const days = wb.getWorksheet("Doanh thu theo ngày")!
    expect(days.getRow(2).values).toEqual([undefined, "01/12/2026", 2, 3.5, 350_000])
    const heat = wb.getWorksheet("Giờ cao điểm")!
    // Hàng 2 là thứ hai, cột 18h là cột thứ 2 + (18 - 7).
    expect(heat.getRow(2).getCell(1).value).toBe("T2")
    expect(heat.getRow(2).getCell(2 + 11).value).toBe(2)
    expect(wb.getWorksheet("Khách thân thiết")!.getCell("B2").value).toBe("Nguyễn Văn Ấn")
  })
})

describe("xuất PDF", () => {
  it("tạo được file PDF có nhúng font tiếng Việt", async () => {
    const buffer = await reportToPdf(report, "10:00 03/12/2026")
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-")
    expect(buffer.length).toBeGreaterThan(5000)
    expect(buffer.toString("latin1")).toContain("BeVietnamPro")
  }, 30_000)
})
