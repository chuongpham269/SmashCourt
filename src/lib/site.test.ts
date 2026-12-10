import { describe, expect, it } from "vitest"

import { isNavActive } from "./site"

describe("isNavActive", () => {
  it("trang chủ chỉ active khi đúng là /", () => {
    expect(isNavActive("/", "/")).toBe(true)
    expect(isNavActive("/", "/san")).toBe(false)
  })

  it("mục khác active cho cả trang con", () => {
    expect(isNavActive("/san", "/san")).toBe(true)
    expect(isNavActive("/san", "/san/abc")).toBe(true)
  })

  it("không nhầm tiền tố giống nhau", () => {
    expect(isNavActive("/dat-san", "/dat-san-nhanh")).toBe(false)
  })

  it("pathname rỗng thì không active", () => {
    expect(isNavActive("/san", null)).toBe(false)
  })
})
