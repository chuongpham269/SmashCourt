import { describe, expect, it } from "vitest"

import { formatVnd } from "./format"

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
