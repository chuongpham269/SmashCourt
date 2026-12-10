// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

const auth = vi.fn()
const findUnique = vi.fn()
vi.mock("@/auth", () => ({ auth }))
vi.mock("next/cache", () => ({ io: async () => {} }))
vi.mock("@/lib/db", () => ({ db: { user: { findUnique } } }))
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
  notFound: () => {
    throw new Error("NOT_FOUND")
  },
}))

const { requireAdmin, requireUser } = await import("./session")

const customer = { id: "u1", name: "An", email: "an@example.com", role: "CUSTOMER" }
const admin = { id: "a1", name: "Admin", email: "admin@example.com", role: "ADMIN" }

describe("requireUser / requireAdmin", () => {
  beforeEach(() => {
    auth.mockReset()
    findUnique.mockReset()
  })

  it("chưa đăng nhập: chuyển tới trang đăng nhập kèm đường dẫn quay lại", async () => {
    auth.mockResolvedValue(null)
    await expect(requireUser("/tai-khoan")).rejects.toThrow(
      "REDIRECT:/dang-nhap?callbackUrl=%2Ftai-khoan"
    )
  })

  it("đã đăng nhập: trả về user đọc từ database", async () => {
    auth.mockResolvedValue({ user: { id: "u1", role: "CUSTOMER" } })
    findUnique.mockResolvedValue(customer)
    await expect(requireUser()).resolves.toEqual(customer)
  })

  it("tài khoản đã bị xóa dù cookie còn hạn: coi như chưa đăng nhập", async () => {
    auth.mockResolvedValue({ user: { id: "u1", role: "CUSTOMER" } })
    findUnique.mockResolvedValue(null)
    await expect(requireUser("/tai-khoan")).rejects.toThrow(/^REDIRECT:/)
  })

  it("khách thường vào trang admin: 404", async () => {
    auth.mockResolvedValue({ user: { id: "u1", role: "CUSTOMER" } })
    findUnique.mockResolvedValue(customer)
    await expect(requireAdmin()).rejects.toThrow("NOT_FOUND")
  })

  it("quyền lấy từ database, không tin role trong cookie", async () => {
    // Cookie cũ ghi ADMIN nhưng database đã hạ quyền xuống CUSTOMER.
    auth.mockResolvedValue({ user: { id: "u1", role: "ADMIN" } })
    findUnique.mockResolvedValue(customer)
    await expect(requireAdmin()).rejects.toThrow("NOT_FOUND")
  })

  it("admin vào được trang admin", async () => {
    auth.mockResolvedValue({ user: { id: "a1", role: "ADMIN" } })
    findUnique.mockResolvedValue(admin)
    await expect(requireAdmin()).resolves.toEqual(admin)
  })

  it("admin chưa đăng nhập: chuyển tới đăng nhập rồi quay lại /admin", async () => {
    auth.mockResolvedValue(null)
    await expect(requireAdmin()).rejects.toThrow("REDIRECT:/dang-nhap?callbackUrl=%2Fadmin")
  })
})
