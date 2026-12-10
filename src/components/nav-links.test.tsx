import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { NavLinks } from "./nav-links"

describe("NavLinks", () => {
  it("hiển thị đủ các mục menu bằng tiếng Việt", () => {
    render(<NavLinks pathname="/" />)
    expect(screen.getByRole("link", { name: "Trang chủ" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Sân" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Đặt sân" })).toBeInTheDocument()
  })

  it("đánh dấu mục đang mở bằng aria-current", () => {
    render(<NavLinks pathname="/dat-san" />)
    expect(screen.getByRole("link", { name: "Đặt sân" })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("link", { name: "Trang chủ" })).not.toHaveAttribute("aria-current")
  })

  it("chưa biết đường dẫn thì không mục nào active", () => {
    render(<NavLinks pathname={null} />)
    for (const link of screen.getAllByRole("link")) {
      expect(link).not.toHaveAttribute("aria-current")
    }
  })
})
