# Đặc tả hệ thống đặt sân thể thao

> Đồ án môn học. Tài liệu này là nguồn sự thật duy nhất: mọi prompt trong `docs/PROMPTS.md` đều yêu cầu đọc file này trước. Khi đổi quyết định, sửa file này trước rồi mới sửa code.

## 1. Phạm vi

- **Một cơ sở duy nhất**, một chủ sân tự vận hành website.
- **3 môn**: cầu lông, tennis, pickleball. **Mỗi môn 10 sân** (tổng 30 sân).
- Chỉ có website responsive, giao diện **tiếng Việt**, có **dark mode**.
- Phong cách giao diện: thể thao, hiện đại (màu chủ đạo năng động, chữ đậm, thẻ bo góc, ảnh sân lớn).

## 2. Vai trò

| Vai trò                         | Quyền                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------ |
| Khách vãng lai (chưa đăng nhập) | Xem sân, xem lịch trống, xem đánh giá                                                      |
| Khách hàng (`CUSTOMER`)         | Như trên + đặt sân, thanh toán, hủy, xem lịch sử, đánh giá, nhận thông báo                 |
| Quản trị (`ADMIN`)              | Toàn quyền quản lý: sân, giá, khóa sân, đơn, tạo đơn hộ khách, hoàn tiền, báo cáo, nhật ký |

> Không có vai trò nhân viên riêng: việc "tạo đơn hộ khách gọi điện hoặc đến trực tiếp" do `ADMIN` thực hiện.

## 3. Quy tắc nghiệp vụ

### 3.1 Đặt sân

- Giờ mở cửa: **07:00–22:00 mỗi ngày**, như nhau cho mọi sân.
- Chọn **giờ bắt đầu tự do theo bước 30 phút**; thời lượng **30 phút đến 2 giờ**, bội số của 30 phút. Giờ kết thúc không được quá 22:00.
- Đặt trước **tối đa 7 ngày**, **tối thiểu 1 giờ** trước giờ bắt đầu.
- Không có thời gian đệm giữa hai lượt.
- Mỗi khách có **tối đa 3 đơn đang hoạt động** (trạng thái `PENDING_PAYMENT` hoặc `CONFIRMED` và chưa kết thúc).
- Không có đặt định kỳ, không đổi giờ hoặc đổi sân phía khách.
- **Chống đặt trùng ở tầng database** (xem mục 6).

### 3.2 Giá

- Giá tính theo **từng ô 30 phút**, rồi cộng lại (một đơn có thể vắt qua giờ cao điểm và thấp điểm).
- Bảng giá phụ thuộc: **môn**, **loại ngày** (ngày thường / cuối tuần / ngày lễ), **khung giờ** (cao điểm / thấp điểm).
- Có thể đặt **giá riêng cho một sân cụ thể**; giá riêng của sân ưu tiên hơn giá chung của môn.
- Ngày lễ do admin khai báo trong bảng `Holiday`.
- Chưa có dịch vụ thêm, voucher, gói thành viên, tích điểm.

### 3.3 Thanh toán

- **Trả 100% online** qua **VNPay (môi trường sandbox)**.
- Sau khi tạo đơn, sân được **giữ 15 phút**; quá hạn chưa thanh toán thì đơn chuyển `EXPIRED` và nhả sân.
- Đơn admin tạo hộ khách: ghi nhận thanh toán **tiền mặt** (`CASH`), trạng thái `CONFIRMED` ngay.
- Không xuất hóa đơn.

### 3.4 Hủy và hoàn tiền

- Khách chỉ được hủy khi **thời điểm hủy ≤ giờ bắt đầu − 24 giờ**. (Hệ quả: đơn đặt trong vòng 24 giờ trước giờ chơi thì không hủy được; giao diện phải báo rõ trước khi khách thanh toán.)
- Hủy hợp lệ → `CANCELLED_REFUND_PENDING`, sân được nhả ngay.
- **Admin hoàn tiền thủ công** ngoài hệ thống rồi bấm xác nhận → `REFUNDED`.
- Không xử lý no-show.

### 3.5 Đánh giá

- Khách chỉ đánh giá được đơn `CONFIRMED` **đã kết thúc**, mỗi đơn **1 đánh giá** (1–5 sao + bình luận).
- Admin có thể ẩn đánh giá không phù hợp.

### 3.6 Thông báo

- Kênh: **email** và **thông báo trong hệ thống** (biểu tượng chuông).
- Ngoài thông báo đơn, hệ thống còn gửi mail **xác nhận email** và **đặt lại mật khẩu** (xem 3.8).
- Sự kiện: đặt thành công (đã thanh toán), thanh toán thất bại hoặc hết hạn, hủy đơn, hoàn tiền xong. Admin nhận thông báo trong hệ thống khi có đơn mới hoặc yêu cầu hoàn tiền.

### 3.7 Admin

- Quản lý sân (thêm, sửa, ảnh, ẩn sân), bảng giá, ngày lễ, **khóa sân theo khoảng thời gian** (bảo trì).
- **Lịch tổng quan dạng timeline** (trục dọc là sân, trục ngang là giờ), **kéo thả để dời đơn** (vẫn phải qua kiểm tra trùng).
- Tạo đơn hộ khách (chọn khách có sẵn hoặc nhập tên + số điện thoại).
- Xử lý hoàn tiền.
- **Báo cáo**: doanh thu theo ngày/tháng, tỉ lệ lấp đầy, giờ cao điểm, khách thân thiết; **xuất Excel và PDF**.
- **Nhật ký thao tác**: ai làm gì, với đối tượng nào, lúc nào, dữ liệu trước và sau.

> Phạm vi đồ án: lịch timeline/kéo thả, tạo đơn hộ, xử lý hoàn tiền trên giao diện và trang nhật ký
> **không làm**. Thao tác admin vẫn được ghi AuditLog trong database; đơn chờ hoàn tiền hiện ở trang
> Tổng quan để admin hoàn tiền thủ công.

### 3.8 Đăng nhập

- **Email + mật khẩu, bắt buộc xác nhận email**:
  - Đăng ký xong, hệ thống gửi mail chứa **link xác nhận** (hiệu lực 24 giờ, dùng một lần).
  - **Chưa xác nhận thì không đăng nhập được**. Màn hình đăng nhập báo rõ và có nút **"Gửi lại mail xác nhận"** (tối đa 1 lần mỗi 60 giây).
  - **Quên mật khẩu**: gửi mail chứa link đặt lại mật khẩu (hiệu lực 1 giờ, dùng một lần).
- **Chỉ đăng nhập bằng email + mật khẩu.** Không có Google, Facebook hay số điện thoại + OTP.
- Không đăng nhập vẫn xem được sân; bấm đặt thì yêu cầu đăng nhập.

## 4. Công nghệ đã chốt

| Hạng mục            | Lựa chọn                                                                                           | Lý do                                                               |
| ------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Framework           | **Next.js (App Router) + TypeScript**, fullstack một khối                                          | Deploy Vercel thẳng, một repo, một ngôn ngữ                         |
| UI                  | **Tailwind CSS + shadcn/ui**, **next-themes** (dark mode), **lucide-react**                        | Hiện đại, nhanh, dark mode sẵn                                      |
| Form và validate    | **react-hook-form + zod** (dùng chung schema zod cho client và server)                             |                                                                     |
| Database            | **PostgreSQL trên Supabase**                                                                       | Có `EXCLUDE` constraint chống trùng lịch, có Realtime, có `pg_cron` |
| ORM                 | **Prisma** (constraint đặc biệt viết bằng SQL migration)                                           |                                                                     |
| Auth                | **Auth.js (NextAuth v5)**: chỉ Credentials (email + mật khẩu), session JWT, `role` trong token     |                                                                     |
| Thanh toán          | **VNPay sandbox**                                                                                  | Tài liệu tiếng Việt, sandbox miễn phí                               |
| Realtime            | **Supabase Realtime (Broadcast)**                                                                  | Vercel serverless không giữ được WebSocket server                   |
| Hết hạn đơn 15 phút | **`pg_cron` trên Supabase** chạy mỗi phút + dọn đơn hết hạn ngay trong transaction đặt sân         | Vercel Cron gói miễn phí chỉ chạy 1 lần/ngày                        |
| Email               | **Resend** (+ React Email cho template)                                                            |                                                                     |
| Xuất file           | **exceljs** (Excel), **@react-pdf/renderer** (PDF)                                                 |                                                                     |
| Biểu đồ             | **Recharts**                                                                                       |                                                                     |
| Kéo thả timeline    | **@dnd-kit** (tự dựng lưới, không dùng FullCalendar resource timeline vì là bản trả phí)           |                                                                     |
| Ngày giờ            | **`src/lib/time.ts`**: độ lệch cố định UTC+7 (Việt Nam không có giờ mùa hè), date-fns để định dạng | Không phụ thuộc múi giờ máy chủ                                     |
| Test                | **Vitest** (unit, tích hợp với DB test), **Playwright** (E2E luồng chính)                          |                                                                     |
| Deploy              | **Vercel** + Supabase                                                                              |                                                                     |

## 5. Mô hình dữ liệu

> Chi tiết đầy đủ: `prisma/schema.prisma`. Trong PostgreSQL, bảng và cột dùng snake_case (ví dụ bảng `bookings`, cột `court_id`).
> Tất cả các bảng bật Row Level Security không có policy, để khóa anon của Supabase không đọc ghi được qua REST API.

- `User`: id, name, email (unique), emailVerified?, phone, passwordHash?, image, role (`CUSTOMER`|`ADMIN`), createdAt
- `AuthToken`: id, userId, type (`VERIFY_EMAIL`|`RESET_PASSWORD`), tokenHash (unique, chỉ lưu bản băm), expiresAt, usedAt, createdAt
- `Court`: id, name, sport (`BADMINTON`|`TENNIS`|`PICKLEBALL`), description, surface, indoor, images (string[]), amenities (string[]), isActive
- `PriceRule`: id, sport, courtId? (null = áp dụng cả môn), dayType (`WEEKDAY`|`WEEKEND`|`HOLIDAY`), startMinute, endMinute (phút trong ngày), pricePerHour
- `Holiday`: date (unique), name
- `CourtBlock`: id, courtId, startAt, endAt, reason, createdById
- `Booking`: id, code (mã ngắn hiển thị), userId, courtId, startAt, endAt, status, totalPrice, expiresAt?, source (`ONLINE`|`ADMIN`), createdById, guestName?, guestPhone?, note, cancelledAt, refundedAt, createdAt
  - status: `PENDING_PAYMENT`, `CONFIRMED`, `EXPIRED`, `PAYMENT_FAILED`, `CANCELLED_REFUND_PENDING`, `REFUNDED`, `CANCELLED_BY_ADMIN`
- `Payment`: id, bookingId, provider (`VNPAY`|`CASH`), amount, status, txnRef (unique), providerTxnNo, rawData (json), paidAt
- `Review`: id, bookingId (unique), userId, courtId, rating, comment, isHidden, createdAt
- `Notification`: id, userId, type, title, body, link, readAt, createdAt
- `AuditLog`: id, actorId, action, entityType, entityId, before (json), after (json), createdAt

## 6. Chống đặt trùng

1. Thời gian lưu kiểu `timestamptz` (UTC); mọi quy tắc giờ (07:00–22:00, 24 giờ, 7 ngày) tính theo `Asia/Ho_Chi_Minh`. **Server Vercel chạy UTC**, nên không bao giờ dùng `new Date().getHours()` trực tiếp.
2. Ràng buộc trong PostgreSQL (extension `btree_gist`):
   ```sql
   ALTER TABLE "bookings" ADD CONSTRAINT "bookings_no_overlap"
   EXCLUDE USING gist ("court_id" WITH =, tstzrange("start_at", "end_at", '[)') WITH &&)
   WHERE ("status" IN ('PENDING_PAYMENT', 'CONFIRMED'));
   ```
   Ngoài ra có các CHECK (lỗi `23514`): bước 30 phút, thời lượng 30 phút đến 2 giờ, trong giờ 07:00–22:00, đơn chờ thanh toán phải có `expires_at`. Tất cả nằm trong `prisma/migrations/*_init/migration.sql`.
3. Tạo đơn trong **một transaction**: khóa dòng `Court` (`SELECT ... FOR UPDATE`) và dòng `User` (để đếm giới hạn 3 đơn an toàn) → chuyển các đơn `PENDING_PAYMENT` đã quá `expiresAt` của sân đó sang `EXPIRED` → kiểm tra `CourtBlock` → insert. Lỗi vi phạm constraint (mã `23P01`) trả về thông báo "Khung giờ vừa có người đặt".
4. Kéo thả dời đơn của admin cũng đi qua đúng logic này.

## 7. Giả định (sửa nếu sai)

- Không có hạn nộp, quy định công nghệ hay mẫu báo cáo bắt buộc từ giảng viên.
- Làm một mình, tuần tự theo `docs/PROMPTS.md`.
