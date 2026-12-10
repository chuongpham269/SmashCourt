-- CreateEnum
CREATE TYPE "role" AS ENUM ('CUSTOMER', 'ADMIN');

-- CreateEnum
CREATE TYPE "sport" AS ENUM ('BADMINTON', 'TENNIS', 'PICKLEBALL');

-- CreateEnum
CREATE TYPE "day_type" AS ENUM ('WEEKDAY', 'WEEKEND', 'HOLIDAY');

-- CreateEnum
CREATE TYPE "booking_status" AS ENUM ('PENDING_PAYMENT', 'CONFIRMED', 'EXPIRED', 'PAYMENT_FAILED', 'CANCELLED_REFUND_PENDING', 'REFUNDED', 'CANCELLED_BY_ADMIN');

-- CreateEnum
CREATE TYPE "booking_source" AS ENUM ('ONLINE', 'ADMIN');

-- CreateEnum
CREATE TYPE "payment_provider" AS ENUM ('VNPAY', 'CASH');

-- CreateEnum
CREATE TYPE "payment_status" AS ENUM ('PENDING', 'SUCCESS', 'FAILED');

-- CreateEnum
CREATE TYPE "auth_token_type" AS ENUM ('VERIFY_EMAIL', 'RESET_PASSWORD');

-- CreateEnum
CREATE TYPE "notification_type" AS ENUM ('BOOKING_CONFIRMED', 'BOOKING_EXPIRED', 'PAYMENT_FAILED', 'BOOKING_CANCELLED', 'BOOKING_REFUNDED', 'BOOKING_CHANGED', 'ADMIN_NEW_BOOKING', 'ADMIN_REFUND_REQUEST');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "email_verified" TIMESTAMPTZ,
    "phone" TEXT,
    "password_hash" TEXT NOT NULL,
    "image" TEXT,
    "role" "role" NOT NULL DEFAULT 'CUSTOMER',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "auth_token_type" NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "used_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "courts" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "sport" "sport" NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "surface" TEXT NOT NULL,
    "indoor" BOOLEAN NOT NULL DEFAULT true,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "amenities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "courts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_rules" (
    "id" UUID NOT NULL,
    "sport" "sport" NOT NULL,
    "court_id" UUID,
    "day_type" "day_type" NOT NULL,
    "start_minute" INTEGER NOT NULL,
    "end_minute" INTEGER NOT NULL,
    "price_per_hour" INTEGER NOT NULL,

    CONSTRAINT "price_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "holidays" (
    "id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "holidays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "court_blocks" (
    "id" UUID NOT NULL,
    "court_id" UUID NOT NULL,
    "start_at" TIMESTAMPTZ NOT NULL,
    "end_at" TIMESTAMPTZ NOT NULL,
    "reason" TEXT NOT NULL DEFAULT '',
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "court_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bookings" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "user_id" UUID,
    "court_id" UUID NOT NULL,
    "start_at" TIMESTAMPTZ NOT NULL,
    "end_at" TIMESTAMPTZ NOT NULL,
    "status" "booking_status" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "total_price" INTEGER NOT NULL,
    "expires_at" TIMESTAMPTZ,
    "source" "booking_source" NOT NULL DEFAULT 'ONLINE',
    "created_by_id" UUID NOT NULL,
    "guest_name" TEXT,
    "guest_phone" TEXT,
    "note" TEXT,
    "cancelled_at" TIMESTAMPTZ,
    "refunded_at" TIMESTAMPTZ,
    "refund_note" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "provider" "payment_provider" NOT NULL,
    "amount" INTEGER NOT NULL,
    "status" "payment_status" NOT NULL DEFAULT 'PENDING',
    "txn_ref" TEXT,
    "provider_txn_no" TEXT,
    "raw_data" JSONB,
    "paid_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "court_id" UUID NOT NULL,
    "rating" SMALLINT NOT NULL,
    "comment" TEXT NOT NULL DEFAULT '',
    "is_hidden" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "notification_type" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "link" TEXT,
    "read_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "auth_tokens_token_hash_key" ON "auth_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "auth_tokens_user_id_type_idx" ON "auth_tokens"("user_id", "type");

-- CreateIndex
CREATE INDEX "courts_sport_is_active_sort_order_idx" ON "courts"("sport", "is_active", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "courts_sport_name_key" ON "courts"("sport", "name");

-- CreateIndex
CREATE INDEX "price_rules_sport_day_type_idx" ON "price_rules"("sport", "day_type");

-- CreateIndex
CREATE INDEX "price_rules_court_id_idx" ON "price_rules"("court_id");

-- CreateIndex
CREATE UNIQUE INDEX "holidays_date_key" ON "holidays"("date");

-- CreateIndex
CREATE INDEX "court_blocks_court_id_start_at_idx" ON "court_blocks"("court_id", "start_at");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_code_key" ON "bookings"("code");

-- CreateIndex
CREATE INDEX "bookings_court_id_start_at_idx" ON "bookings"("court_id", "start_at");

-- CreateIndex
CREATE INDEX "bookings_user_id_status_idx" ON "bookings"("user_id", "status");

-- CreateIndex
CREATE INDEX "bookings_status_expires_at_idx" ON "bookings"("status", "expires_at");

-- CreateIndex
CREATE INDEX "bookings_start_at_idx" ON "bookings"("start_at");

-- CreateIndex
CREATE UNIQUE INDEX "payments_txn_ref_key" ON "payments"("txn_ref");

-- CreateIndex
CREATE INDEX "payments_booking_id_idx" ON "payments"("booking_id");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_booking_id_key" ON "reviews"("booking_id");

-- CreateIndex
CREATE INDEX "reviews_court_id_is_hidden_created_at_idx" ON "reviews"("court_id", "is_hidden", "created_at");

-- CreateIndex
CREATE INDEX "notifications_user_id_read_at_created_at_idx" ON "notifications"("user_id", "read_at", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs"("actor_id");

-- AddForeignKey
ALTER TABLE "auth_tokens" ADD CONSTRAINT "auth_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_rules" ADD CONSTRAINT "price_rules_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "courts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "court_blocks" ADD CONSTRAINT "court_blocks_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "courts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "court_blocks" ADD CONSTRAINT "court_blocks_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "courts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "courts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- =============================================================================
-- PHẦN VIẾT TAY: các ràng buộc Prisma không biểu diễn được trong schema.prisma.
-- Đặc tả: docs/SPEC.md mục 3.1 và 6. Khi tạo migration mới, KHÔNG xóa phần này.
-- =============================================================================

-- Cho phép dùng toán tử "=" của uuid trong chỉ mục GiST (cần cho EXCLUDE bên dưới).
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---- Chống đặt trùng lịch ----------------------------------------------------
-- Hai đơn "đang giữ sân" (chờ thanh toán hoặc đã xác nhận) trên cùng một sân
-- không được có khoảng thời gian giao nhau. Khoảng [start, end) nên hai đơn liền
-- kề (08:00-09:00 và 09:00-10:00) vẫn hợp lệ. Vi phạm trả về lỗi SQLSTATE 23P01.
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_no_overlap"
  EXCLUDE USING gist (
    "court_id" WITH =,
    tstzrange("start_at", "end_at", '[)') WITH &&
  )
  WHERE ("status" IN ('PENDING_PAYMENT', 'CONFIRMED'));

-- ---- Kiểm tra dữ liệu đơn đặt sân ---------------------------------------------
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_time_order" CHECK ("end_at" > "start_at"),
  -- Thời lượng 30 phút đến 2 giờ.
  ADD CONSTRAINT "bookings_duration" CHECK (
    "end_at" - "start_at" BETWEEN INTERVAL '30 minutes' AND INTERVAL '120 minutes'
  ),
  -- Bắt đầu/kết thúc theo bước 30 phút. Giờ Việt Nam lệch UTC +7 giờ (bội số của 30 phút)
  -- nên kiểm tra trên UTC là đủ.
  ADD CONSTRAINT "bookings_slot_alignment" CHECK (
    (EXTRACT(EPOCH FROM "start_at")::bigint % 1800) = 0
    AND (EXTRACT(EPOCH FROM "end_at")::bigint % 1800) = 0
  ),
  -- Trong giờ mở cửa 07:00-22:00 (giờ Việt Nam).
  ADD CONSTRAINT "bookings_opening_hours" CHECK (
    ("start_at" AT TIME ZONE 'Asia/Ho_Chi_Minh')::time BETWEEN TIME '07:00' AND TIME '21:30'
    AND ("end_at" AT TIME ZONE 'Asia/Ho_Chi_Minh')::time BETWEEN TIME '07:30' AND TIME '22:00'
  ),
  ADD CONSTRAINT "bookings_price_non_negative" CHECK ("total_price" >= 0),
  -- Đơn chờ thanh toán phải có hạn thanh toán.
  ADD CONSTRAINT "bookings_pending_has_expiry" CHECK (
    "status" <> 'PENDING_PAYMENT' OR "expires_at" IS NOT NULL
  ),
  -- Phải biết đơn của ai: tài khoản khách hoặc tên khách vãng lai.
  ADD CONSTRAINT "bookings_has_customer" CHECK (
    "user_id" IS NOT NULL OR "guest_name" IS NOT NULL
  );

-- ---- Kiểm tra các bảng khác ---------------------------------------------------
ALTER TABLE "court_blocks"
  ADD CONSTRAINT "court_blocks_time_order" CHECK ("end_at" > "start_at");

ALTER TABLE "price_rules"
  ADD CONSTRAINT "price_rules_minutes" CHECK (
    "start_minute" >= 0 AND "end_minute" <= 1440 AND "start_minute" < "end_minute"
    AND "start_minute" % 30 = 0 AND "end_minute" % 30 = 0
  ),
  ADD CONSTRAINT "price_rules_price_positive" CHECK ("price_per_hour" > 0);

ALTER TABLE "payments"
  ADD CONSTRAINT "payments_amount_non_negative" CHECK ("amount" >= 0);

ALTER TABLE "reviews"
  ADD CONSTRAINT "reviews_rating_range" CHECK ("rating" BETWEEN 1 AND 5);

-- ---- Row Level Security --------------------------------------------------------
-- Supabase tự mở REST API cho schema public bằng khóa anon (khóa này nằm ở trình duyệt).
-- Bật RLS và không tạo policy nào => anon/authenticated không đọc ghi được gì qua API đó.
-- Ứng dụng kết nối bằng chủ sở hữu bảng (Prisma) nên không bị ảnh hưởng.
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "auth_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "courts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "price_rules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "holidays" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "court_blocks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "bookings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reviews" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
