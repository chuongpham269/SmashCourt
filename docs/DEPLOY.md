# Deploy lên Vercel

Hướng dẫn đưa SmashCourt lên Vercel (gói Hobby miễn phí), dùng database Supabase đã tạo ở bước 2.

## Đã chuẩn bị sẵn trong code

| Vấn đề trên Vercel                                                        | Cách xử lý                                                                                                                               |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Server mặc định ở Mỹ, database ở Singapore: mỗi truy vấn chậm thêm ~200ms | `vercel.json` đặt vùng chạy `sin1` (Singapore)                                                                                           |
| Serverless mở nhiều instance, dễ làm đầy kết nối database                 | App dùng Supabase **transaction pooler** (cổng 6543); mỗi instance giữ tối đa 3 kết nối, đóng kết nối rảnh sau 10 giây (`src/lib/db.ts`) |
| Prisma Client sinh ra lúc cài đặt, Vercel có thể dùng cache cũ            | `npm run build` chạy `prisma generate` trước `next build`                                                                                |
| Vercel chạy giờ UTC                                                       | Mọi xử lý giờ dùng helper cố định UTC+7 trong `src/lib/time.ts`; test chạy với múi giờ khác để kiểm chứng                                |
| Link trong email phải trỏ về domain thật                                  | Dùng `APP_URL`; nếu thiếu thì tự lấy domain production của Vercel                                                                        |
| Migration không chạy trên Vercel                                          | Chạy `npm run db:migrate` từ máy bạn trước khi deploy bản có thay đổi schema                                                             |

## Bước 1: Đưa code lên GitHub

1. Vào <https://github.com/new>, tạo repository mới (để **Private** cũng được), **không** tick tạo README/.gitignore.
2. Trong thư mục dự án, chạy (thay `TEN-BAN/TEN-REPO`):

   ```powershell
   git remote add origin https://github.com/TEN-BAN/TEN-REPO.git
   ```

   ```powershell
   git push -u origin master
   ```

   `.env.local` (chứa mật khẩu) đã nằm trong `.gitignore` nên không bị đẩy lên. Kiểm tra trên GitHub cho chắc.

## Bước 2: Tạo project trên Vercel

1. Vào <https://vercel.com>, đăng nhập bằng GitHub.
2. **Add New → Project**, chọn repository vừa tạo, bấm **Import**.
3. Framework tự nhận là **Next.js**. Giữ nguyên Build Command, Install Command, Output Directory.
4. Mở mục **Environment Variables**, thêm các biến ở bảng dưới (chép giá trị từ `.env.local`, riêng `APP_URL` xem ghi chú).
5. Bấm **Deploy**.

## Biến môi trường cần khai báo

| Biến                                                                   | Giá trị                                                                                            |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                         | Giống `.env.local` (transaction pooler, cổng **6543**, có `?pgbouncer=true`)                       |
| `DIRECT_URL`                                                           | Giống `.env.local` (session pooler, cổng 5432)                                                     |
| `AUTH_SECRET`                                                          | Giống `.env.local`, hoặc tạo mới bằng `npx auth secret` (tạo mới thì mọi người phải đăng nhập lại) |
| `APP_URL`                                                              | Domain Vercel của bạn, ví dụ `https://smashcourt.vercel.app` (không có `/` ở cuối)                 |
| `RESEND_API_KEY`                                                       | API key Resend (xem mục Email)                                                                     |
| `EMAIL_FROM`                                                           | Để trống nếu chưa có domain riêng                                                                  |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`            | Lịch thời gian thực, xem [REALTIME.md](REALTIME.md)                                                |
| `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_URL`, `VNPAY_RETURN_URL` | Thanh toán, xem [VNPAY.md](VNPAY.md)                                                               |

Để mặc định cả 3 môi trường (Production, Preview, Development) cho mỗi biến. Thiếu `DATABASE_URL` thì build
sẽ dừng với lỗi `Thiếu biến môi trường DATABASE_URL`.

Không cần khai báo `SEED_ADMIN_*` (chỉ dùng khi chạy seed ở máy bạn).

Lần deploy đầu chưa biết domain thì cứ để trống `APP_URL`: app tự dùng domain production của Vercel.
Khi biết domain, vào **Settings → Environment Variables** thêm `APP_URL`, rồi **Deployments → ⋯ → Redeploy**
(biến môi trường chỉ có tác dụng với lần deploy sau khi sửa).

## Email (Resend)

Trên Vercel không có terminal để xem link như khi dev, nên **phải có `RESEND_API_KEY`** thì người dùng mới
nhận được mail xác nhận và đăng nhập được.

1. Tạo tài khoản tại <https://resend.com>, vào **API Keys → Create API Key** (quyền Sending access).
2. Dán key vào `RESEND_API_KEY` trên Vercel (và vào `.env.local` nếu muốn dev cũng gửi mail thật).

Giới hạn gói miễn phí khi **chưa xác minh domain**: chỉ gửi được tới **chính email đăng ký tài khoản Resend**,
người gửi là `onboarding@resend.dev`. Đủ để tự demo, nhưng người khác đăng ký sẽ không nhận được mail.
Muốn gửi cho mọi người: thêm domain của bạn trong **Resend → Domains**, khai báo các bản ghi DNS theo hướng dẫn,
rồi đặt `EMAIL_FROM`, ví dụ `SmashCourt <no-reply@ten-mien-cua-ban.com>`.

Tài khoản seed (admin và `khach1..3@example.com`) đã được xác nhận sẵn nên đăng nhập được ngay, không cần mail.

## Kiểm tra sau khi deploy

- Mở trang chủ, trang `/dang-nhap`; đăng nhập bằng tài khoản admin trong seed.
- Đăng ký bằng chính email tài khoản Resend, kiểm tra link trong mail mở đúng domain Vercel.
- Vercel → project → **Logs**: không có lỗi kết nối database. Nếu thấy lỗi `[email]`, kiểm tra `RESEND_API_KEY`.
- **Settings → Functions**: vùng chạy (Function Region) là Singapore (`sin1`).

## Những lần deploy sau

- Mỗi lần `git push` lên nhánh chính, Vercel tự build và deploy.
- Nếu thay đổi `prisma/schema.prisma` hoặc thêm migration: chạy `npm run db:migrate` ở máy bạn **trước** khi push,
  để database có cột/bảng mới trước khi code mới chạy.

## Tự hủy đơn quá 15 phút chưa thanh toán (pg_cron)

Đơn mới được giữ sân 15 phút. Một lịch chạy mỗi phút trên Supabase chuyển các đơn quá hạn sang
`EXPIRED`. (Khi có người đặt, ứng dụng cũng tự nhả đơn quá hạn của sân đó, nên lịch này chủ yếu
giúp trạng thái đơn và lịch trống luôn đúng.) Làm một lần:

1. Chạy `npm run db:migrate` ở máy bạn (tạo hàm `public.expire_pending_bookings()`).
2. Supabase Dashboard → **Database → Extensions** → tìm `pg_cron` → **Enable**.
3. Supabase Dashboard → **SQL Editor** → **New query** → dán nội dung file
   [`docs/sql/pg-cron-expire-bookings.sql`](sql/pg-cron-expire-bookings.sql) → **Run**.
4. Kiểm tra: chạy `SELECT jobname, schedule, active FROM cron.job;` thấy `expire-pending-bookings`,
   `* * * * *`, `true`. Sau 1–2 phút, `SELECT status, start_time FROM cron.job_run_details ORDER BY
start_time DESC LIMIT 5;` thấy `succeeded`.
