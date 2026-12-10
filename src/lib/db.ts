import "server-only"

import { PrismaPg } from "@prisma/adapter-pg"

import { PrismaClient } from "@/generated/prisma/client"

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error("Thiếu biến môi trường DATABASE_URL (xem .env.example).")
  }
  // DATABASE_URL là chuỗi kết nối pooled (Supabase pooler, chế độ transaction) để chạy tốt trên serverless.
  // Trên Vercel mỗi instance chỉ giữ vài kết nối và đóng kết nối rảnh sớm, tránh làm đầy pooler
  // khi có nhiều instance chạy song song.
  const adapter = new PrismaPg({
    connectionString,
    max: process.env.VERCEL ? 3 : 10,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  })
  return new PrismaClient({ adapter })
}

// Giữ một instance duy nhất khi dev server hot-reload, tránh mở quá nhiều kết nối.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const db = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db
}
