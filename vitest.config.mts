import { fileURLToPath } from "node:url"
import { loadEnv } from "vite"
import { defineConfig } from "vitest/config"

export default defineConfig(({ mode }) => ({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // "server-only" chỉ có ý nghĩa khi Next.js build; trong test thì bỏ qua.
      "server-only": fileURLToPath(new URL("./src/test/empty-module.ts", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    // Nạp .env, .env.local... để test tích hợp đọc được DATABASE_URL.
    env: loadEnv(mode, process.cwd(), ""),
    // next-auth import "next/server" không có đuôi .js, Node ESM không tự tìm được;
    // để Vite xử lý (inline) thì import được.
    server: { deps: { inline: ["next-auth"] } },
  },
}))
