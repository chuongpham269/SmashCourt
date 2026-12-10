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

| Biến                                                                               | Giá trị                                                                                                                                   |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                                     | Giống `.env.local` (transaction pooler, cổng **6543**, có `?pgbouncer=true`)                                                              |
| `DIRECT_URL`                                                                       | Giống `.env.local` (session pooler, cổng 5432)                                                                                            |
| `AUTH_SECRET`                                                                      | Giống `.env.local`, hoặc tạo mới bằng `npx auth secret` (tạo mới thì mọi người phải đăng nhập lại)                                        |
| `APP_URL`                                                                          | Domain Vercel của bạn, ví dụ `https://smashcourt.vercel.app` (không có `/` ở cuối)                                                        |
| `BREVO_API_KEY` hoặc `RESEND_API_KEY`                                              | Khóa gửi mail (xem mục Email)                                                                                                             |
| `EMAIL_FROM`                                                                       | Người gửi; bắt buộc khi dùng Brevo (email đã xác minh)                                                                                    |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`                        | Lịch thời gian thực, xem [REALTIME.md](REALTIME.md)                                                                                       |
| `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_URL`, `VNPAY_RETURN_URL`             | Thanh toán, xem [VNPAY.md](VNPAY.md)                                                                                                      |
| `CRON_SECRET`                                                                      | Chuỗi ngẫu nhiên cho lịch nhả đơn quá hạn, xem mục pg_cron bên dưới                                                                       |
| `VIETQR_BANK`, `VIETQR_ACCOUNT_NO`, `VIETQR_ACCOUNT_NAME`, `SEPAY_WEBHOOK_API_KEY` | Chuyển khoản qua mã QR (miễn phí), xem [SEPAY.md](SEPAY.md)                                                                               |
| `SUPABASE_SERVICE_ROLE_KEY`                                                        | Chỉ để admin tải ảnh sân lên Supabase Storage (bucket `court-images`, tự tạo khi tải ảnh đầu tiên). **Không** thêm tiền tố `NEXT_PUBLIC_` |

Để mặc định cả 3 môi trường (Production, Preview, Development) cho mỗi biến. Thiếu `DATABASE_URL` thì build
sẽ dừng với lỗi `Thiếu biến môi trường DATABASE_URL`.

Không cần khai báo `SEED_ADMIN_*` (chỉ dùng khi chạy seed ở máy bạn).

Lần deploy đầu chưa biết domain thì cứ để trống `APP_URL`: app tự dùng domain production của Vercel.
Khi biết domain, vào **Settings → Environment Variables** thêm `APP_URL`, rồi **Deployments → ⋯ → Redeploy**
(biến môi trường chỉ có tác dụng với lần deploy sau khi sửa).

## Email (Brevo hoặc Resend)

Trên Vercel không có terminal để xem link như khi dev, nên **phải cấu hình một dịch vụ gửi mail** thì người
dùng mới nhận được mail xác nhận và đăng nhập được. Có `BREVO_API_KEY` thì app dùng Brevo, không có thì dùng
`RESEND_API_KEY`.

### Brevo (khuyên dùng cho đồ án)

Không cần tên miền riêng: chỉ cần xác minh một địa chỉ người gửi là gửi được tới mọi người. Gói miễn phí
khoảng 300 mail/ngày.

1. Đăng ký tại <https://www.brevo.com>.
2. **Senders, Domains & Dedicated IPs → Senders → Add a sender**: tên `SmashCourt`, email của bạn, rồi bấm link
   xác nhận Brevo gửi về hộp thư.
3. **SMTP & API → tab API Keys → Generate a new API key**. Khóa đúng có dạng `xkeysib-...`.
   (Tab SMTP có khóa `xsmtpsib-...`: **không dùng được** với app này.)
4. Điền vào `.env.local` và thêm lên Vercel:
   - `BREVO_API_KEY=xkeysib-...`
   - `EMAIL_FROM=SmashCourt <email-vua-xac-minh@gmail.com>`
5. **Security → Authorised IPs**: nếu đang bật thì tắt, vì máy chủ Vercel đổi IP liên tục.

Người gửi là Gmail nên mail có thể vào thư mục Spam; lúc demo nhắc người dùng kiểm tra cả mục này.

### Resend

1. Tạo tài khoản tại <https://resend.com>, vào **API Keys → Create API Key** (quyền Sending access).
2. Dán key vào `RESEND_API_KEY`.

Khi **chưa xác minh domain**, Resend chỉ gửi được tới **chính email đăng ký tài khoản Resend**, người gửi là
`onboarding@resend.dev`. Muốn gửi cho mọi người: thêm domain trong **Resend → Domains**, khai báo DNS, rồi đặt
`EMAIL_FROM`, ví dụ `SmashCourt <no-reply@ten-mien-cua-ban.com>`.

Tài khoản seed (admin và `khach1..3@example.com`) đã được xác nhận sẵn nên đăng nhập được ngay, không cần mail.

## Ảnh sân (Supabase Storage)

Trang **Quản trị → Sân** cho tải ảnh lên Supabase Storage. Cần `NEXT_PUBLIC_SUPABASE_URL` và
`SUPABASE_SERVICE_ROLE_KEY` (Supabase → Project Settings → API Keys → `service_role`/secret).
Khóa này chỉ dùng ở server để tạo bucket công khai `court-images` (đổi tên bằng
`SUPABASE_STORAGE_BUCKET` nếu muốn) và tạo link tải lên có chữ ký; trình duyệt tải ảnh thẳng lên
Supabase nên không bị giới hạn dung lượng request của Vercel. Mỗi ảnh tối đa 5 MB (JPG, PNG, WebP),
mỗi sân tối đa 8 ảnh.

## Kiểm tra sau khi deploy

- Mở trang chủ, trang `/dang-nhap`; đăng nhập bằng tài khoản admin trong seed.
- Đăng ký bằng chính email tài khoản Resend, kiểm tra link trong mail mở đúng domain Vercel.
- Vercel → project → **Logs**: không có lỗi kết nối database. Nếu thấy lỗi `[email]`, kiểm tra `BREVO_API_KEY`/`RESEND_API_KEY` và `EMAIL_FROM`.
- **Settings → Functions**: vùng chạy (Function Region) là Singapore (`sin1`).

## Những lần deploy sau

- Mỗi lần `git push` lên nhánh chính, Vercel tự build và deploy.
- Nếu thay đổi `prisma/schema.prisma` hoặc thêm migration: chạy `npm run db:migrate` ở máy bạn **trước** khi push,
  để database có cột/bảng mới trước khi code mới chạy.

## Tự hủy đơn quá 15 phút chưa thanh toán (pg_cron)

Đơn mới được giữ sân 15 phút. Mỗi phút cần có một lịch chuyển các đơn quá hạn sang `EXPIRED`.
(Khi có người đặt, ứng dụng cũng tự nhả đơn quá hạn của sân đó, nên lịch này chủ yếu giúp trạng
thái đơn, lịch trống và thông báo luôn đúng.)

**Cách khuyên dùng: pg_cron gọi web** (nhả đơn + báo khách qua chuông và email):

1. Supabase Dashboard → **Database → Extensions** → bật `pg_cron` và `pg_net`.
2. Tạo một chuỗi bí mật ngẫu nhiên, ví dụ chạy `node -e "console.log(crypto.randomUUID())"`.
   Thêm biến `CRON_SECRET` với giá trị đó trên Vercel rồi **Redeploy**. (Ở máy bạn thì điền vào
   `.env.local` nếu muốn thử route ở localhost.)
3. Mở [`docs/sql/pg-cron-expire-bookings-via-app.sql`](sql/pg-cron-expire-bookings-via-app.sql),
   dán vào **SQL Editor**, thay domain và `CRON_SECRET` ngay trong SQL Editor (không sửa file trong
   repo), rồi **Run**.
4. Kiểm tra sau 1–2 phút: `SELECT status_code, content FROM net._http_response ORDER BY created DESC
LIMIT 5;` thấy `200` và `{"expired":0}`. Gặp `401` là bí mật hai bên không khớp.

**Cách dự phòng: chỉ SQL** (không cần `CRON_SECRET`, nhưng khách không nhận thông báo hết hạn):

1. Chạy `npm run db:migrate` ở máy bạn (tạo hàm `public.expire_pending_bookings()`).
2. Bật `pg_cron` như trên.
3. Dán [`docs/sql/pg-cron-expire-bookings.sql`](sql/pg-cron-expire-bookings.sql) vào **SQL Editor** → **Run**.
4. Kiểm tra: `SELECT jobname, schedule, active FROM cron.job;` thấy `expire-pending-bookings`.

Chỉ dùng **một** trong hai cách.
