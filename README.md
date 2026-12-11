# SmashCourt: Web đặt sân thể thao

Đồ án môn học: website đặt sân cầu lông, tennis, pickleball cho một cơ sở (30 sân).

- Đặc tả yêu cầu: [docs/SPEC.md](docs/SPEC.md)
- Lộ trình làm từng bước: [docs/PROMPTS.md](docs/PROMPTS.md)

Chức năng đã làm: xem sân và lịch trống, đặt sân giữ chỗ 15 phút, thanh toán (VNPay sandbox,
chuyển khoản VietQR + SePay), lịch thời gian thực, lịch sử và hủy đơn, thông báo và email, đánh giá
sân; khu quản trị gồm tổng quan, sân, bảng giá, ngày lễ, khóa sân, đánh giá, báo cáo thống kê (biểu
đồ, xuất Excel/PDF). Đồ án dừng ở bước 16 của lộ trình; các bước 15, 17, 18 không làm.

## Công nghệ

Next.js 16 (App Router, TypeScript), Tailwind CSS 4, shadcn/ui, next-themes (dark mode), Vitest,
PostgreSQL (Supabase) + Prisma 7.
Hướng dẫn: deploy [docs/DEPLOY.md](docs/DEPLOY.md), thanh toán VNPay sandbox [docs/VNPAY.md](docs/VNPAY.md), chuyển khoản VietQR + SePay [docs/SEPAY.md](docs/SEPAY.md), lịch thời gian thực [docs/REALTIME.md](docs/REALTIME.md).

## Chạy dự án

Yêu cầu Node.js 22 trở lên.

```bash
npm install                  # tự chạy prisma generate
cp .env.example .env.local   # rồi điền DATABASE_URL, DIRECT_URL, SEED_ADMIN_*
npm run db:migrate           # tạo bảng trên database
npm run db:seed              # nạp dữ liệu mẫu (XÓA dữ liệu cũ)
npm run dev
```

Mở http://localhost:3000.

### Tài khoản mẫu sau khi seed

- Admin: email và mật khẩu bạn đặt ở `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`.
- Khách: `khach1@example.com`, `khach2@example.com`, `khach3@example.com`, mật khẩu xem hằng số
  `CUSTOMER_PASSWORD` trong [prisma/seed.ts](prisma/seed.ts).

Seed tạo 30 sân, bảng giá 3 môn (và giá riêng cho Tennis Sân 1), 4 ngày lễ, khoảng 600 đơn trong 14 ngày
qua (dữ liệu cho báo cáo) và vài đơn sắp tới ở đủ các trạng thái.

## Đăng nhập và email

- Chỉ đăng nhập bằng email + mật khẩu (Auth.js). Đăng ký xong phải bấm link xác nhận trong email mới đăng nhập được.
- Chưa cấu hình `BREVO_API_KEY` hoặc `RESEND_API_KEY` thì email không được gửi đi mà **in ra terminal** đang chạy `npm run dev`
  (tìm dòng `[email]`, mở link trong đó để xác nhận email hoặc đặt lại mật khẩu).
- Quyền được kiểm tra ở server qua `requireUser()` / `requireAdmin()` trong `src/lib/session.ts`;
  `src/proxy.ts` chỉ chuyển hướng sớm cho tiện.

## Deploy

Xem [docs/DEPLOY.md](docs/DEPLOY.md) (Vercel + Supabase + Resend).

## Lệnh thường dùng

| Lệnh                     | Tác dụng                         |
| ------------------------ | -------------------------------- |
| `npm run dev`            | Chạy môi trường phát triển       |
| `npm run build`          | Build bản production             |
| `npm run start`          | Chạy bản đã build                |
| `npm run lint`           | Kiểm tra lỗi code bằng ESLint    |
| `npm run typecheck`      | Kiểm tra kiểu TypeScript         |
| `npm test`               | Chạy unit test (Vitest)          |
| `npm run test:watch`     | Chạy test ở chế độ theo dõi      |
| `npm run format`         | Định dạng code bằng Prettier     |
| `npm run db:migrate`     | Áp các migration lên database    |
| `npm run db:migrate:dev` | Tạo migration mới khi sửa schema |
| `npm run db:seed`        | Nạp lại dữ liệu mẫu              |
| `npm run db:reset`       | Xóa sạch, migrate lại và seed    |
| `npm run db:studio`      | Mở Prisma Studio xem dữ liệu     |

## Cấu trúc thư mục

```
docs/                  Đặc tả và prompt từng bước
prisma/
  schema.prisma        Mô hình dữ liệu
  migrations/          Migration SQL (có phần viết tay: chống trùng lịch, CHECK, RLS)
  seed.ts              Dữ liệu mẫu
prisma.config.ts       Cấu hình Prisma CLI (đọc .env.local)
src/
  app/                 Các trang (App Router)
    layout.tsx         Layout gốc: font, theme, header, footer
    page.tsx           Trang chủ
    globals.css        Hệ màu (light/dark), màu từng môn
  components/
    ui/                Component shadcn/ui (sinh tự động, hạn chế sửa)
    site-header.tsx    Header + menu desktop/mobile
    site-footer.tsx    Footer
  lib/
    site.ts            Tên site, thông tin liên hệ, menu
    sports.ts          Thông tin 3 môn (tạm thời hardcode)
    format.ts          Định dạng tiền VND
    db.ts              Prisma client dùng chung (chỉ dùng ở server)
    time.ts            Ngày giờ theo giờ Việt Nam (UTC+7)
    booking-rules.ts   Hằng số quy tắc đặt sân
    booking-code.ts    Sinh mã đơn đặt sân
  generated/prisma/    Prisma Client (sinh tự động, không commit)
```

## Database

- Mọi thời điểm lưu `timestamptz` (UTC). Quy tắc giờ tính theo giờ Việt Nam qua `src/lib/time.ts`.
  Không dùng `getHours()` trực tiếp vì máy chủ Vercel chạy UTC.
- Ràng buộc `bookings_no_overlap` (EXCLUDE) chặn 2 đơn đang giữ sân trùng giờ trên cùng sân,
  lỗi trả về mã `23P01`. Các CHECK chặn giờ lệch bước 30 phút, thời lượng ngoài 30 phút đến 2 giờ,
  ngoài giờ 07:00–22:00.
- Bật Row Level Security cho mọi bảng để khóa anon của Supabase không đọc ghi được dữ liệu qua REST API.
- Khi sửa `schema.prisma`, chạy `npm run db:migrate:dev` để tạo migration mới. Không sửa migration đã áp dụng.
- Test tích hợp (`src/lib/db-constraints.test.ts`) chạy trên database trong `DIRECT_URL`, mỗi test tự rollback;
  không có `DIRECT_URL` thì tự bỏ qua.

## Lưu ý về Next.js 16

Dự án bật `cacheComponents` (mặc định của Next.js 16). Component nào đọc dữ liệu theo request
(`cookies()`, `headers()`, `searchParams`, `usePathname()` ở route động, gọi database...) phải được bọc trong
`<Suspense>` hoặc dùng `"use cache"`. Tài liệu đúng phiên bản nằm trong `node_modules/next/dist/docs/`.
