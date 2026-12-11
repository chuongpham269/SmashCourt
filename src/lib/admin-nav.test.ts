import { describe, expect, it } from "vitest"

import { ADMIN_NAV, isAdminNavActive } from "./admin-nav"

describe("ADMIN_NAV", () => {
  it("đủ các mục quản trị đã làm", () => {
    expect(ADMIN_NAV.map((i) => i.label)).toEqual([
      "Tổng quan",
      "Sân",
      "Bảng giá",
      "Ngày lễ",
      "Khóa sân",
      "Đánh giá",
      "Báo cáo",
    ])
  })

  it("Tổng quan chỉ sáng ở /admin, mục khác sáng cả trang con", () => {
    expect(isAdminNavActive("/admin", "/admin")).toBe(true)
    expect(isAdminNavActive("/admin", "/admin/san")).toBe(false)
    expect(isAdminNavActive("/admin/san", "/admin/san/abc")).toBe(true)
    expect(isAdminNavActive("/admin/san", "/admin/sanh")).toBe(false)
  })
})
