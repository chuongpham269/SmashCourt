// @vitest-environment node
import bcrypt from "bcryptjs"
import { beforeEach, describe, expect, it, vi } from "vitest"

const findUnique = vi.fn()
vi.mock("@/lib/db", () => ({ db: { user: { findUnique } } }))

const { authorizeCredentials, EmailNotVerifiedError } = await import("./authorize")

const passwordHash = bcrypt.hashSync("matkhau123", 4)
const baseUser = {
  id: "u1",
  name: "Nguyễn Văn An",
  email: "an@example.com",
  role: "CUSTOMER" as const,
  passwordHash,
  emailVerified: new Date(),
}

describe("authorizeCredentials", () => {
  beforeEach(() => findUnique.mockReset())

  it("đúng email và mật khẩu, đã xác nhận: trả về user (không kèm mật khẩu)", async () => {
    findUnique.mockResolvedValue(baseUser)
    const user = await authorizeCredentials({ email: "AN@example.com", password: "matkhau123" })
    expect(user).toEqual({
      id: "u1",
      name: "Nguyễn Văn An",
      email: "an@example.com",
      role: "CUSTOMER",
    })
    // Email được chuẩn hóa về chữ thường trước khi tìm.
    expect(findUnique).toHaveBeenCalledWith({ where: { email: "an@example.com" } })
  })

  it("sai mật khẩu: null", async () => {
    findUnique.mockResolvedValue(baseUser)
    expect(await authorizeCredentials({ email: "an@example.com", password: "sai" })).toBeNull()
  })

  it("email không tồn tại: null (cùng kết quả với sai mật khẩu)", async () => {
    findUnique.mockResolvedValue(null)
    expect(await authorizeCredentials({ email: "khong@co.com", password: "matkhau123" })).toBeNull()
  })

  it("đúng mật khẩu nhưng chưa xác nhận email: ném EmailNotVerifiedError", async () => {
    findUnique.mockResolvedValue({ ...baseUser, emailVerified: null })
    const error = await authorizeCredentials({
      email: "an@example.com",
      password: "matkhau123",
    }).catch((e) => e)
    expect(error).toBeInstanceOf(EmailNotVerifiedError)
    expect(error.code).toBe("email_not_verified")
  })

  it("chưa xác nhận + sai mật khẩu: chỉ báo sai thông tin, không tiết lộ trạng thái email", async () => {
    findUnique.mockResolvedValue({ ...baseUser, emailVerified: null })
    expect(await authorizeCredentials({ email: "an@example.com", password: "sai" })).toBeNull()
  })

  it("dữ liệu sai định dạng: null, không truy vấn database", async () => {
    expect(await authorizeCredentials({ email: "abc" })).toBeNull()
    expect(findUnique).not.toHaveBeenCalled()
  })
})
