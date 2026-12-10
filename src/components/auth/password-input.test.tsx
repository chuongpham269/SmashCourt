import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { PasswordInput } from "./password-input"
import { TextField } from "./text-field"

const registration = {
  name: "password",
  onChange: async () => {},
  onBlur: async () => {},
  ref: () => {},
}

describe("PasswordInput", () => {
  it("mặc định ẩn, bấm nút thì hiện, bấm lần nữa thì ẩn", () => {
    render(<PasswordInput id="pw" aria-label="Mật khẩu" />)
    const input = screen.getByLabelText("Mật khẩu")
    expect(input).toHaveAttribute("type", "password")

    fireEvent.click(screen.getByRole("button", { name: "Hiện mật khẩu" }))
    expect(input).toHaveAttribute("type", "text")

    fireEvent.click(screen.getByRole("button", { name: "Ẩn mật khẩu" }))
    expect(input).toHaveAttribute("type", "password")
  })

  it("type truyền vào (kể cả undefined) không ghi đè trạng thái ẩn", () => {
    render(<PasswordInput aria-label="Mật khẩu" type={undefined} />)
    expect(screen.getByLabelText("Mật khẩu")).toHaveAttribute("type", "password")
  })

  it("qua TextField (form đăng ký, đăng nhập): vẫn ẩn và bật/tắt được", () => {
    render(<TextField id="password" label="Mật khẩu" type="password" registration={registration} />)
    const input = screen.getByLabelText("Mật khẩu")
    expect(input).toHaveAttribute("type", "password")
    fireEvent.click(screen.getByRole("button", { name: "Hiện mật khẩu" }))
    expect(input).toHaveAttribute("type", "text")
  })
})
