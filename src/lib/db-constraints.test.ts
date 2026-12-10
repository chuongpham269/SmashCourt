// @vitest-environment node
//
// Test tích hợp: kiểm tra ràng buộc chống đặt trùng và các CHECK trong migration trên database thật.
// Mỗi test chạy trong một transaction rồi ROLLBACK, không để lại dữ liệu.
// Tự bỏ qua khi chưa cấu hình DIRECT_URL/DATABASE_URL (xem .env.example).

import { Client } from "pg"
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest"

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL

type PgError = Error & { code?: string; constraint?: string }

describe.skipIf(!connectionString)("ràng buộc database (cần DATABASE_URL)", () => {
  let client: Client
  let userId: string
  let courtA: string
  let courtB: string
  let codeSeq = 0

  beforeAll(async () => {
    client = new Client({ connectionString })
    await client.connect()
  })

  afterAll(async () => {
    await client?.end()
  })

  beforeEach(async () => {
    await client.query("BEGIN")
    userId = (
      await client.query(
        `INSERT INTO users (id, name, email, password_hash, updated_at)
         VALUES (gen_random_uuid(), 'Test', 'constraint-test-' || gen_random_uuid() || '@example.com', 'x', now())
         RETURNING id`
      )
    ).rows[0].id
    const courts = await client.query(
      `INSERT INTO courts (id, name, sport, surface, updated_at) VALUES
         (gen_random_uuid(), 'Test A ' || gen_random_uuid(), 'BADMINTON', 'PU', now()),
         (gen_random_uuid(), 'Test B ' || gen_random_uuid(), 'BADMINTON', 'PU', now())
       RETURNING id`
    )
    courtA = courts.rows[0].id
    courtB = courts.rows[1].id
  })

  afterEach(async () => {
    await client.query("ROLLBACK")
  })

  /** Tạo đơn trong một SAVEPOINT để lỗi không làm hỏng cả transaction của test. */
  async function book(courtId: string, start: string, end: string, status = "CONFIRMED") {
    codeSeq += 1
    await client.query("SAVEPOINT b")
    try {
      await client.query(
        `INSERT INTO bookings (id, code, user_id, court_id, start_at, end_at, status, total_price, expires_at, created_by_id, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, 100000, $7, $2, now())`,
        [
          `TEST${Date.now()}${codeSeq}`,
          userId,
          courtId,
          start,
          end,
          status,
          status === "PENDING_PAYMENT" ? new Date() : null,
        ]
      )
      await client.query("RELEASE SAVEPOINT b")
    } catch (error) {
      await client.query("ROLLBACK TO SAVEPOINT b")
      throw error
    }
  }

  async function expectRejected(promise: Promise<unknown>, code: string, constraint?: string) {
    const error = (await promise.then(
      () => null,
      (e: PgError) => e
    )) as PgError | null
    expect(error, "đáng lẽ phải bị database từ chối").not.toBeNull()
    expect(error?.code).toBe(code)
    if (constraint) expect(error?.constraint).toBe(constraint)
  }

  const day = "2030-01-07" // thứ Hai
  const at = (hhmm: string) => `${day}T${hhmm}:00+07:00`

  it("chặn hai đơn trùng giờ trên cùng sân (23P01)", async () => {
    await book(courtA, at("08:00"), at("09:00"))
    await expectRejected(book(courtA, at("08:30"), at("09:30")), "23P01", "bookings_no_overlap")
  })

  it("đơn đang chờ thanh toán cũng giữ sân", async () => {
    await book(courtA, at("08:00"), at("09:00"), "PENDING_PAYMENT")
    await expectRejected(book(courtA, at("08:00"), at("09:00")), "23P01", "bookings_no_overlap")
  })

  it("cho phép hai đơn liền kề", async () => {
    await book(courtA, at("08:00"), at("09:00"))
    await expect(book(courtA, at("09:00"), at("10:00"))).resolves.toBeUndefined()
  })

  it("cho phép cùng giờ ở sân khác", async () => {
    await book(courtA, at("08:00"), at("09:00"))
    await expect(book(courtB, at("08:00"), at("09:00"))).resolves.toBeUndefined()
  })

  it.each([
    "EXPIRED",
    "PAYMENT_FAILED",
    "CANCELLED_REFUND_PENDING",
    "REFUNDED",
    "CANCELLED_BY_ADMIN",
  ])("đơn %s không còn giữ sân", async (status) => {
    await book(courtA, at("10:00"), at("11:00"), status)
    await expect(book(courtA, at("10:00"), at("11:00"))).resolves.toBeUndefined()
  })

  it("chặn giờ lệch bước 30 phút", async () => {
    await expectRejected(book(courtA, at("10:15"), at("11:15")), "23514", "bookings_slot_alignment")
  })

  it("chặn thời lượng ngoài 30 phút đến 2 giờ", async () => {
    await expectRejected(book(courtA, at("12:00"), at("14:30")), "23514", "bookings_duration")
  })

  it("chặn ngoài giờ mở cửa 07:00 đến 22:00", async () => {
    await expectRejected(book(courtA, at("06:30"), at("07:30")), "23514", "bookings_opening_hours")
    await expectRejected(book(courtA, at("21:30"), at("22:30")), "23514", "bookings_opening_hours")
    await expect(book(courtA, at("07:00"), at("07:30"))).resolves.toBeUndefined()
    await expect(book(courtA, at("21:00"), at("22:00"))).resolves.toBeUndefined()
  })
})
