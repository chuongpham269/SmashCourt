import { describe, expect, it } from "vitest"

import { formatRating, formatVnd, publicDisplayName } from "./format"

describe("formatVnd", () => {
  it("dùng dấu chấm phân cách hàng nghìn và ký hiệu ₫", () => {
    expect(formatVnd(80000)).toBe("80.000 ₫")
    expect(formatVnd(1250000)).toBe("1.250.000 ₫")
  })

  it("không hiển thị phần thập phân", () => {
    expect(formatVnd(0)).toBe("0 ₫")
    expect(formatVnd(99999.6)).toBe("100.000 ₫")
  })
})

describe("publicDisplayName", () => {
  it("chỉ hiện tên và chữ cái đầu của họ", () => {
    expect(publicDisplayName("Nguyễn Văn An")).toBe("An N.")
    expect(publicDisplayName("  đặng   thu  ")).toBe("thu Đ.")
  })

  it("tên một chữ giữ nguyên, tên rỗng thành Khách", () => {
    expect(publicDisplayName("Bình")).toBe("Bình")
    expect(publicDisplayName("   ")).toBe("Khách")
  })
})

describe("formatRating", () => {
  it("một chữ số thập phân, dấu phẩy", () => {
    expect(formatRating(4.3333)).toBe("4,3")
    expect(formatRating(5)).toBe("5,0")
  })
})
