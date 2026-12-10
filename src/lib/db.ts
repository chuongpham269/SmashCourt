import "server-only"

import { PrismaPg } from "@prisma/adapter-pg"

import { PrismaClient } from "@/generated/prisma/client"

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error("Thiếu biến môi trường DATABASE_URL (xem .env.example).")
  }
  // DATABASE_URL là chuỗi kết nối pooled (Supabase pooler, chế độ transaction) để chạy tốt trên serverless.
  const adapter = new PrismaPg({ connectionString })
  return new PrismaClient({ adapter })
}

// Giữ một instance duy nhất khi dev server hot-reload, tránh mở quá nhiều kết nối.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const db = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db
}
