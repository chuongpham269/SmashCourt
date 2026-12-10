import { config } from "dotenv"
import { defineConfig } from "prisma/config"

// Prisma 7 không tự đọc file .env. Dùng chung .env.local với Next.js (ưu tiên), sau đó tới .env.
config({ path: [".env.local", ".env"], quiet: true })

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // CLI (migrate, studio) dùng kết nối trực tiếp/session. App lúc chạy dùng DATABASE_URL (pooled), xem src/lib/db.ts.
    url: process.env.DIRECT_URL ?? "",
  },
})
