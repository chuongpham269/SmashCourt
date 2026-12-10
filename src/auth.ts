// Cấu hình Auth.js (NextAuth v5). Chỉ đăng nhập bằng email + mật khẩu (docs/SPEC.md mục 3.8).
// Session dạng JWT lưu trong cookie httpOnly, mang theo id và role.
// Lưu ý: JWT chỉ dùng cho kiểm tra nhanh (proxy, giao diện). Mọi chỗ cần quyền thật sự
// phải gọi requireUser()/requireAdmin() trong src/lib/session.ts (đọc lại user từ database).
import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"

import { authorizeCredentials } from "@/lib/authorize"

export { EmailNotVerifiedError } from "@/lib/authorize"

export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: SESSION_MAX_AGE_SECONDS },
  pages: { signIn: "/dang-nhap" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mật khẩu", type: "password" },
      },
      authorize: authorizeCredentials,
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      // `user` chỉ có ở lần đăng nhập đầu tiên; các request sau giữ nguyên token.
      if (user?.id) {
        token.id = user.id
        token.role = user.role
      }
      return token
    },
    session({ session, token }) {
      if (token.id) session.user.id = token.id
      if (token.role) session.user.role = token.role
      return session
    },
  },
})
