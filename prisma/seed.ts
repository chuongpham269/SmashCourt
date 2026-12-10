// Dữ liệu mẫu cho môi trường phát triển và demo.
// Chạy: npx prisma db seed   (hoặc tự động sau npx prisma migrate reset)
//
// CẢNH BÁO: script XÓA TOÀN BỘ dữ liệu hiện có rồi tạo lại. Không chạy trên database thật đang dùng.
//
// Tài khoản tạo ra:
// - Admin: email/mật khẩu lấy từ SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD trong .env.local
// - 3 khách mẫu: khach1@example.com, khach2@example.com, khach3@example.com
//   mật khẩu chung là CUSTOMER_PASSWORD bên dưới (chỉ dùng để test).

import { config } from "dotenv"

config({ path: [".env.local", ".env"], quiet: true })

import { PrismaPg } from "@prisma/adapter-pg"
import bcrypt from "bcryptjs"

import {
  BookingStatus,
  DayType,
  PrismaClient,
  Sport,
  type Court,
  type PriceRule,
} from "../src/generated/prisma/client"
import { generateBookingCode } from "../src/lib/booking-code"
import { PAYMENT_HOLD_MINUTES } from "../src/lib/booking-rules"
import { addDaysToDateKey, dayOfWeekOfDateKey, toVnDateKey, vnDateTime } from "../src/lib/time"

const CUSTOMER_PASSWORD = "Khach@12345"

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL
if (!connectionString) throw new Error("Thiếu DIRECT_URL/DATABASE_URL trong .env.local")
if (process.env.NODE_ENV === "production")
  throw new Error("Không chạy seed ở môi trường production.")

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) })

// ---------------------------------------------------------------------------
// Dữ liệu tĩnh
// ---------------------------------------------------------------------------

const H = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number)
  return h * 60 + m
}

type PriceTable = Record<DayType, { from: string; to: string; perHour: number }[]>

// Giá mỗi giờ (VND). Cao điểm 17:00-22:00, cuối tuần đắt hơn, ngày lễ đắt nhất.
const SPORT_PRICES: Record<Sport, PriceTable> = {
  BADMINTON: {
    WEEKDAY: [
      { from: "07:00", to: "17:00", perHour: 80_000 },
      { from: "17:00", to: "22:00", perHour: 120_000 },
    ],
    WEEKEND: [
      { from: "07:00", to: "17:00", perHour: 100_000 },
      { from: "17:00", to: "22:00", perHour: 140_000 },
    ],
    HOLIDAY: [{ from: "07:00", to: "22:00", perHour: 160_000 }],
  },
  TENNIS: {
    WEEKDAY: [
      { from: "07:00", to: "17:00", perHour: 200_000 },
      { from: "17:00", to: "22:00", perHour: 280_000 },
    ],
    WEEKEND: [
      { from: "07:00", to: "17:00", perHour: 250_000 },
      { from: "17:00", to: "22:00", perHour: 320_000 },
    ],
    HOLIDAY: [{ from: "07:00", to: "22:00", perHour: 360_000 }],
  },
  PICKLEBALL: {
    WEEKDAY: [
      { from: "07:00", to: "17:00", perHour: 120_000 },
      { from: "17:00", to: "22:00", perHour: 160_000 },
    ],
    WEEKEND: [
      { from: "07:00", to: "17:00", perHour: 140_000 },
      { from: "17:00", to: "22:00", perHour: 180_000 },
    ],
    HOLIDAY: [{ from: "07:00", to: "22:00", perHour: 200_000 }],
  },
}

// Sân Tennis 1 là sân trung tâm (có khán đài) nên có giá riêng, cao hơn giá chung của môn.
const CENTER_COURT_PRICES: PriceTable = {
  WEEKDAY: [
    { from: "07:00", to: "17:00", perHour: 260_000 },
    { from: "17:00", to: "22:00", perHour: 340_000 },
  ],
  WEEKEND: [
    { from: "07:00", to: "17:00", perHour: 300_000 },
    { from: "17:00", to: "22:00", perHour: 380_000 },
  ],
  HOLIDAY: [{ from: "07:00", to: "22:00", perHour: 420_000 }],
}

function courtSeed(sport: Sport, index: number) {
  const n = index + 1
  switch (sport) {
    case "BADMINTON":
      return {
        surface: n <= 6 ? "Thảm PU chuyên dụng" : "Sàn gỗ phủ thảm",
        indoor: true,
        description:
          "Sân cầu lông trong nhà tiêu chuẩn thi đấu, thảm chống trơn, đèn LED chống chói, trần cao 9 m.",
        amenities: ["Đèn LED chống chói", "Điều hòa", "Phòng thay đồ", "Nước uống miễn phí"],
      }
    case "TENNIS":
      return {
        surface: "Sân cứng acrylic",
        indoor: false,
        description:
          n === 1
            ? "Sân trung tâm có khán đài 200 chỗ, mặt sân cứng acrylic chuẩn ITF, đèn chiếu sáng thi đấu."
            : "Sân tennis ngoài trời mặt cứng acrylic, hệ thống đèn cho buổi tối.",
        amenities: ["Đèn chiếu sáng", "Ghế nghỉ có mái che", "Phòng thay đồ", "Bãi đỗ xe"],
      }
    case "PICKLEBALL":
      return {
        surface: "Sân cứng acrylic",
        indoor: n <= 5,
        description: "Sân pickleball kích thước chuẩn, lưới thi đấu, có cho thuê vợt và bóng.",
        amenities: ["Cho thuê vợt", "Đèn chiếu sáng", "Nước uống miễn phí", "Bãi đỗ xe"],
      }
  }
}

// Ngày lễ dương lịch cố định. Tết Nguyên đán và Giỗ Tổ theo âm lịch: admin tự thêm ở trang quản trị.
const HOLIDAYS = [
  { date: "2027-01-01", name: "Tết Dương lịch" },
  { date: "2027-04-30", name: "Ngày Giải phóng miền Nam" },
  { date: "2027-05-01", name: "Quốc tế Lao động" },
  { date: "2027-09-02", name: "Quốc khánh" },
]

// ---------------------------------------------------------------------------
// Tính giá (bản đơn giản cho seed). Bước 6 sẽ có module tính giá chính thức.
// ---------------------------------------------------------------------------

function dayTypeOf(dateKey: string, holidayKeys: Set<string>): DayType {
  if (holidayKeys.has(dateKey)) return "HOLIDAY"
  const dow = dayOfWeekOfDateKey(dateKey)
  return dow === 0 || dow === 6 ? "WEEKEND" : "WEEKDAY"
}

function priceFor(
  court: Court,
  rules: PriceRule[],
  holidayKeys: Set<string>,
  dateKey: string,
  startMinute: number,
  endMinute: number
): number {
  const dayType = dayTypeOf(dateKey, holidayKeys)
  let total = 0
  for (let m = startMinute; m < endMinute; m += 30) {
    const matches = (r: PriceRule) => r.dayType === dayType && r.startMinute <= m && m < r.endMinute
    const rule =
      rules.find((r) => r.courtId === court.id && matches(r)) ??
      rules.find((r) => r.courtId === null && r.sport === court.sport && matches(r))
    if (!rule) throw new Error(`Thiếu giá cho ${court.name} ${dateKey} phút ${m}`)
    total += rule.pricePerHour / 2
  }
  return Math.round(total)
}

// ---------------------------------------------------------------------------
// Seed
// ---------------------------------------------------------------------------

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase()
  const adminPassword = process.env.SEED_ADMIN_PASSWORD
  if (!adminEmail || !adminPassword) {
    throw new Error("Cần đặt SEED_ADMIN_EMAIL và SEED_ADMIN_PASSWORD trong .env.local")
  }
  if (adminPassword.length < 8) throw new Error("SEED_ADMIN_PASSWORD cần ít nhất 8 ký tự")

  console.log("Xóa dữ liệu cũ...")
  await db.$executeRawUnsafe(`
    TRUNCATE TABLE audit_logs, notifications, reviews, payments, bookings, court_blocks,
      price_rules, holidays, courts, auth_tokens, users RESTART IDENTITY CASCADE
  `)

  console.log("Tạo tài khoản...")
  const now = new Date()
  const [adminHash, customerHash] = await Promise.all([
    bcrypt.hash(adminPassword, 10),
    bcrypt.hash(CUSTOMER_PASSWORD, 10),
  ])
  const admin = await db.user.create({
    data: {
      name: "Quản trị viên",
      email: adminEmail,
      passwordHash: adminHash,
      role: "ADMIN",
      emailVerified: now,
    },
  })
  const customers = await Promise.all(
    [
      { name: "Nguyễn Văn An", phone: "0901000001" },
      { name: "Trần Thị Bình", phone: "0901000002" },
      { name: "Lê Minh Châu", phone: "0901000003" },
    ].map((c, i) =>
      db.user.create({
        data: {
          ...c,
          email: `khach${i + 1}@example.com`,
          passwordHash: customerHash,
          emailVerified: now,
        },
      })
    )
  )
  const [an, binh, chau] = customers

  console.log("Tạo 30 sân...")
  const courts: Court[] = []
  for (const sport of Object.values(Sport)) {
    for (let i = 0; i < 10; i++) {
      courts.push(
        await db.court.create({
          data: { name: `Sân ${i + 1}`, sport, sortOrder: i + 1, ...courtSeed(sport, i) },
        })
      )
    }
  }
  const courtOf = (sport: Sport, n: number) =>
    courts.find((c) => c.sport === sport && c.name === `Sân ${n}`)!

  console.log("Tạo bảng giá và ngày lễ...")
  const toRules = (sport: Sport, table: PriceTable, courtId: string | null) =>
    Object.entries(table).flatMap(([dayType, ranges]) =>
      ranges.map((r) => ({
        sport,
        courtId,
        dayType: dayType as DayType,
        startMinute: H(r.from),
        endMinute: H(r.to),
        pricePerHour: r.perHour,
      }))
    )
  await db.priceRule.createMany({
    data: [
      ...Object.values(Sport).flatMap((sport) => toRules(sport, SPORT_PRICES[sport], null)),
      ...toRules("TENNIS", CENTER_COURT_PRICES, courtOf("TENNIS", 1).id),
    ],
  })
  await db.holiday.createMany({
    data: HOLIDAYS.map((h) => ({ date: new Date(`${h.date}T00:00:00Z`), name: h.name })),
  })
  const rules = await db.priceRule.findMany()
  const holidayKeys = new Set(HOLIDAYS.map((h) => h.date))

  console.log("Tạo đơn đặt sân mẫu...")
  const today = toVnDateKey(now)
  let bookingCount = 0

  async function createBooking(opts: {
    court: Court
    dateKey: string
    from: string
    to: string
    status: BookingStatus
    userId?: string
    guest?: { name: string; phone: string }
    review?: { rating: number; comment: string }
  }) {
    const { court, dateKey, status } = opts
    const startMinute = H(opts.from)
    const endMinute = H(opts.to)
    const totalPrice = priceFor(court, rules, holidayKeys, dateKey, startMinute, endMinute)
    const startAt = vnDateTime(dateKey, startMinute)
    const isAdminBooking = !!opts.guest
    const paid =
      status === "CONFIRMED" || status === "CANCELLED_REFUND_PENDING" || status === "REFUNDED"
    // Đơn mẫu được coi như tạo trước giờ chơi 2 ngày (hoặc trước giờ hiện tại nếu vậy là tương lai).
    const createdAt = new Date(Math.min(startAt.getTime() - 2 * 86_400_000, now.getTime()))

    const booking = await db.booking.create({
      data: {
        code: generateBookingCode(),
        courtId: court.id,
        userId: opts.userId ?? null,
        guestName: opts.guest?.name,
        guestPhone: opts.guest?.phone,
        startAt,
        endAt: vnDateTime(dateKey, endMinute),
        status,
        totalPrice,
        source: isAdminBooking ? "ADMIN" : "ONLINE",
        createdById: isAdminBooking ? admin.id : opts.userId!,
        expiresAt:
          status === "PENDING_PAYMENT" || status === "EXPIRED"
            ? new Date(createdAt.getTime() + PAYMENT_HOLD_MINUTES * 60_000)
            : null,
        cancelledAt: status === "CANCELLED_REFUND_PENDING" ? now : null,
        createdAt,
        payments: paid
          ? {
              create: {
                provider: isAdminBooking ? "CASH" : "VNPAY",
                amount: totalPrice,
                status: "SUCCESS",
                txnRef: isAdminBooking ? null : `SEED${Date.now()}${bookingCount}`,
                providerTxnNo: isAdminBooking ? null : String(14000000 + bookingCount),
                paidAt: new Date(createdAt.getTime() + 3 * 60_000),
              },
            }
          : undefined,
      },
    })
    bookingCount++

    if (opts.review && opts.userId) {
      await db.review.create({
        data: {
          bookingId: booking.id,
          userId: opts.userId,
          courtId: court.id,
          rating: opts.review.rating,
          comment: opts.review.comment,
          createdAt: new Date(booking.endAt.getTime() + 3_600_000),
        },
      })
    }
    return booking
  }

  // Lịch sử 14 ngày qua: dữ liệu cho trang báo cáo. Sinh có quy luật, không ngẫu nhiên, để lần nào chạy cũng giống nhau.
  const slots = [
    { from: "07:00", to: "08:30" },
    { from: "09:00", to: "10:00" },
    { from: "17:00", to: "18:30" },
    { from: "18:30", to: "20:00" },
    { from: "20:00", to: "21:30" },
  ]
  const comments = [
    { rating: 5, comment: "Sân sạch, đèn sáng, nhân viên nhiệt tình. Sẽ quay lại!" },
    { rating: 4, comment: "Sân tốt, giờ cao điểm hơi đông người ở khu chờ." },
    { rating: 5, comment: "Đặt online nhanh gọn, đến là vào chơi ngay." },
    { rating: 3, comment: "Sân ổn nhưng bãi xe hơi chật vào buổi tối." },
  ]
  for (let d = -14; d <= -1; d++) {
    const dateKey = addDaysToDateKey(today, d)
    for (const [ci, court] of courts.entries()) {
      for (const [si, slot] of slots.entries()) {
        // Giờ cao điểm kín hơn giờ thấp điểm; sân số nhỏ được đặt nhiều hơn.
        const peak = si >= 2
        if ((ci * 7 + si * 3 + d * 5 + 100) % (peak ? 3 : 5) !== 0) continue
        const customer = customers[(ci + si + d + 30) % customers.length]
        const withReview = (ci + si + d + 30) % 9 === 0
        await createBooking({
          court,
          dateKey,
          ...slot,
          status: "CONFIRMED",
          userId: customer.id,
          review: withReview ? comments[(ci + si) % comments.length] : undefined,
        })
      }
    }
  }

  // Các đơn sắp tới, minh họa đủ trạng thái.
  const tomorrow = addDaysToDateKey(today, 1)
  const in3Days = addDaysToDateKey(today, 3)
  const in5Days = addDaysToDateKey(today, 5)
  await createBooking({
    court: courtOf("BADMINTON", 1),
    dateKey: tomorrow,
    from: "18:00",
    to: "19:30",
    status: "CONFIRMED",
    userId: an.id,
  })
  // Đơn hết hạn trùng giờ với đơn trên: hợp lệ vì đơn EXPIRED không giữ sân.
  await createBooking({
    court: courtOf("BADMINTON", 1),
    dateKey: tomorrow,
    from: "18:00",
    to: "19:00",
    status: "EXPIRED",
    userId: chau.id,
  })
  await createBooking({
    court: courtOf("TENNIS", 1),
    dateKey: tomorrow,
    from: "07:00",
    to: "09:00",
    status: "CONFIRMED",
    userId: binh.id,
  })
  await createBooking({
    court: courtOf("PICKLEBALL", 3),
    dateKey: tomorrow,
    from: "19:00",
    to: "20:00",
    status: "CONFIRMED",
    guest: { name: "Phạm Quốc Dũng", phone: "0912345678" },
  })
  await createBooking({
    court: courtOf("BADMINTON", 2),
    dateKey: in3Days,
    from: "20:00",
    to: "21:00",
    status: "CANCELLED_REFUND_PENDING",
    userId: an.id,
  })
  await createBooking({
    court: courtOf("PICKLEBALL", 1),
    dateKey: in5Days,
    from: "17:30",
    to: "19:00",
    status: "CONFIRMED",
    userId: chau.id,
  })

  console.log("Tạo khóa sân, thông báo, nhật ký...")
  await db.courtBlock.create({
    data: {
      courtId: courtOf("TENNIS", 10).id,
      startAt: vnDateTime(in3Days, H("07:00")),
      endAt: vnDateTime(in3Days, H("12:00")),
      reason: "Sơn lại vạch sân",
      createdById: admin.id,
    },
  })
  await db.notification.createMany({
    data: [
      {
        userId: an.id,
        type: "BOOKING_CONFIRMED",
        title: "Đặt sân thành công",
        body: "Sân 1 Cầu lông, 18:00–19:30 ngày mai đã được xác nhận.",
        link: "/tai-khoan/don-dat",
      },
      {
        userId: an.id,
        type: "BOOKING_CANCELLED",
        title: "Đã hủy đơn",
        body: "Đơn Sân 2 Cầu lông đã được hủy. Tiền sẽ được hoàn trong 1–3 ngày làm việc.",
        link: "/tai-khoan/don-dat",
        readAt: now,
      },
      {
        userId: admin.id,
        type: "ADMIN_REFUND_REQUEST",
        title: "Có yêu cầu hoàn tiền",
        body: `${an.name} đã hủy đơn Sân 2 Cầu lông, cần hoàn tiền.`,
        link: "/admin/don-dat",
      },
    ],
  })
  await db.auditLog.create({
    data: {
      actorId: null,
      action: "system.seed",
      entityType: "system",
      entityId: "seed",
      after: { users: 1 + customers.length, courts: courts.length, bookings: bookingCount },
    },
  })

  console.log(
    `Xong: 1 admin, ${customers.length} khách, ${courts.length} sân, ${rules.length} quy tắc giá, ` +
      `${HOLIDAYS.length} ngày lễ, ${bookingCount} đơn đặt sân.`
  )
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
