import { describe, expect, it } from "vitest"

import { ADMIN_NAV, isAdminNavActive } from "./admin-nav"

describe("ADMIN_NAV", () => {
  it("đủ 10 mục theo đặc tả", () => {
    expect(ADMIN_NAV.map((i) => i.label)).toEqual([
      "Tổng quan",
      "Lịch sân",
      "Đơn đặt",
      "Sân",
      "Bảng giá",
      "Ngày lễ",
      "Khóa sân",
      "Đánh giá",
      "Báo cáo",
      "Nhật ký",
    ])
  })

  it("Tổng quan chỉ sáng ở /admin, mục khác sáng cả trang con", () => {
    expect(isAdminNavActive("/admin", "/admin")).toBe(true)
    expect(isAdminNavActive("/admin", "/admin/san")).toBe(false)
    expect(isAdminNavActive("/admin/san", "/admin/san/abc")).toBe(true)
    expect(isAdminNavActive("/admin/san", "/admin/sanh")).toBe(false)
  })
})
