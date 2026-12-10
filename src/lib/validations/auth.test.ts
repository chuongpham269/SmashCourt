import { describe, expect, it } from "vitest"

import { zodFieldErrors } from "@/lib/action-result"

import { loginSchema, profileSchema, registerSchema, safeCallbackUrl } from "./auth"

const validRegister = {
  name: "Nguyễn Văn An",
  email: "  An.Nguyen@Example.COM ",
  phone: "",
  password: "matkhau123",
  confirmPassword: "matkhau123",
}

function errorsOf(result: { success: boolean; error?: unknown }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return result.success ? {} : zodFieldErrors(result.error as any)
}

describe("registerSchema", () => {
  it("chấp nhận dữ liệu hợp lệ, chuẩn hóa email về chữ thường, bỏ số điện thoại rỗng", () => {
    const result = registerSchema.safeParse(validRegister)
    expect(result.success).toBe(true)
    expect(result.data?.email).toBe("an.nguyen@example.com")
    expect(result.data?.phone).toBeUndefined()
  })

  it("báo lỗi tiếng Việt cho email sai", () => {
    const result = registerSchema.safeParse({ ...validRegister, email: "abc" })
    expect(errorsOf(result).email).toBe("Email không hợp lệ")
  })

  it("mật khẩu phải đủ 8 ký tự, có chữ và số", () => {
    expect(
      errorsOf(
        registerSchema.safeParse({ ...validRegister, password: "a1", confirmPassword: "a1" })
      ).password
    ).toMatch(/ít nhất 8/)
    expect(
      errorsOf(
        registerSchema.safeParse({
          ...validRegister,
          password: "12345678",
          confirmPassword: "12345678",
        })
      ).password
    ).toMatch(/chữ cái/)
    expect(
      errorsOf(
        registerSchema.safeParse({
          ...validRegister,
          password: "abcdefgh",
          confirmPassword: "abcdefgh",
        })
      ).password
    ).toMatch(/chữ số/)
  })

  it("báo lỗi ở ô nhập lại khi mật khẩu không khớp", () => {
    const result = registerSchema.safeParse({ ...validRegister, confirmPassword: "khac12345" })
    expect(errorsOf(result).confirmPassword).toBe("Mật khẩu nhập lại không khớp")
  })

  it("kiểm tra số điện thoại Việt Nam", () => {
    expect(registerSchema.safeParse({ ...validRegister, phone: "0901 234 567" }).data?.phone).toBe(
      "0901234567"
    )
    expect(registerSchema.safeParse({ ...validRegister, phone: "+84901234567" }).success).toBe(true)
    expect(errorsOf(registerSchema.safeParse({ ...validRegister, phone: "0123" })).phone).toMatch(
      /không hợp lệ/
    )
  })

  it("họ tên quá ngắn bị từ chối", () => {
    expect(errorsOf(registerSchema.safeParse({ ...validRegister, name: " A " })).name).toMatch(
      /ít nhất 2/
    )
  })
})

describe("loginSchema", () => {
  it("không áp quy tắc độ mạnh mật khẩu khi đăng nhập", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true)
  })

  it("bắt buộc nhập mật khẩu", () => {
    expect(errorsOf(loginSchema.safeParse({ email: "a@b.co", password: "" })).password).toBe(
      "Vui lòng nhập mật khẩu"
    )
  })
})

describe("profileSchema", () => {
  it("cho phép bỏ trống số điện thoại", () => {
    expect(profileSchema.safeParse({ name: "Trần Bình", phone: "" }).data).toEqual({
      name: "Trần Bình",
    })
  })
})

describe("safeCallbackUrl", () => {
  it("giữ đường dẫn nội bộ", () => {
    expect(safeCallbackUrl("/dat-san?mon=tennis")).toBe("/dat-san?mon=tennis")
  })

  it("chặn chuyển hướng sang trang khác (open redirect)", () => {
    expect(safeCallbackUrl("https://evil.com")).toBe("/")
    expect(safeCallbackUrl("//evil.com")).toBe("/")
    expect(safeCallbackUrl("/\\evil.com")).toBe("/")
    expect(safeCallbackUrl(undefined)).toBe("/")
    expect(safeCallbackUrl(42, "/tai-khoan")).toBe("/tai-khoan")
  })
})
