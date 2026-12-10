# Lịch trống cập nhật thời gian thực

Trang `/dat-san` tự cập nhật khi có người đặt, thanh toán, hủy, khi đơn hết hạn giữ chỗ, khi admin dời
giờ hoặc khóa sân, không cần tải lại trang.

## Cách hoạt động

1. **Database gửi tin** (Supabase Realtime Broadcast): trigger trên bảng `bookings` và `court_blocks`
   gọi hàm `notify_availability_changed(môn, ngày)`, hàm này gọi `realtime.send()` lên kênh
   `availability:<MÔN>:<YYYY-MM-DD>`, ví dụ `availability:BADMINTON:2026-12-20`.
   Xem `prisma/migrations/20261211100000_availability_realtime/migration.sql`.
2. **Trình duyệt nghe kênh** của môn + ngày đang xem (dùng anon key công khai). Có tin thì tải lại dữ
   liệu lưới. Nếu ô khách đang chọn vừa bị người khác đặt, lựa chọn bị bỏ và khách nhận thông báo.

Vì sao gửi từ trigger trong database thay vì từ code ứng dụng:

- Phủ mọi đường làm thay đổi lịch, kể cả **pg_cron nhả đơn hết hạn** (chạy trong database, không qua
  ứng dụng) và IPN VNPay. Không sợ quên gọi ở một chỗ nào đó.
- Tin chỉ được gửi khi transaction thành công: đặt trùng giờ bị rollback thì không có tin rác.
- Máy chủ không cần khóa service role. Tin chỉ có môn và ngày, không có thông tin khách.
- pg_cron nhả 50 đơn cùng lúc thì mỗi (môn, ngày) chỉ gửi 1 tin (trigger theo câu lệnh).

Gửi tin lỗi (ví dụ Realtime chưa sẵn sàng) chỉ ghi cảnh báo trong log database, **không bao giờ làm
hỏng thao tác đặt sân**. Chưa cấu hình khóa thì trang vẫn chạy, chỉ là không tự cập nhật.

## Cấu hình (làm một lần)

1. Supabase Dashboard → **Project Settings → API** (hoặc **API Keys**):
   - **Project URL**, dạng `https://<mã-project>.supabase.co`
   - **anon public** key (hoặc **Publishable key** dạng `sb_publishable_...`). Đây là khóa công khai,
     được phép đưa ra trình duyệt. **Không** dùng `service_role` / Secret key.
2. Điền vào `.env.local`:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://<mã-project>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon public key>
   ```
   Khởi động lại `npm run dev` (biến `NEXT_PUBLIC_*` được gắn vào code lúc khởi động/build).
3. Vercel → **Settings → Environment Variables**: thêm 2 biến trên (không có dấu ngoặc kép) → Redeploy.
4. Supabase Dashboard → **Realtime → Settings**: kiểm tra mục **"Allow public access"** đang **bật**
   (mặc định là bật). Nếu tắt thì chỉ kênh riêng tư hoạt động và lưới sẽ không tự cập nhật.

Lần đầu có trình duyệt kết nối, Supabase tự tạo bảng phân vùng cho tin nhắn Realtime; từ đó các test
trong `src/lib/availability-realtime.db.test.ts` mới kiểm tra được nội dung tin (trước đó tự bỏ qua).

## Thử bằng 2 trình duyệt

1. Chạy `npm run dev`.
2. Mở **cửa sổ A**: Chrome bình thường, vào `http://localhost:3000/dat-san?mon=cau-long&ngay=<ngày mai>`.
   Góc phải phía trên lưới phải hiện chấm xanh **"Cập nhật trực tiếp"**.
3. Mở **cửa sổ B**: cửa sổ ẩn danh (Ctrl+Shift+N) hoặc trình duyệt khác, đăng nhập bằng một tài khoản
   khác (ví dụ khách mẫu `khach2@example.com`), vào cùng môn và ngày.
4. Ở **A**, bấm chọn một ô trống (ví dụ Sân 1, 18:00), chưa bấm "Tiếp tục".
5. Ở **B**, chọn đúng ô đó → **Tiếp tục** → tích ô đồng ý → **Thanh toán** (tạo đơn giữ chỗ).
6. Trong khoảng 1 giây, cửa sổ **A**: ô đó chuyển sang "đã đặt", lựa chọn bị bỏ và hiện thông báo
   "Khung giờ bạn chọn vừa có người đặt...".
7. Thử thêm: để đơn ở B quá 15 phút (hoặc chạy `SELECT public.expire_pending_bookings();` sau khi
   chỉnh `expires_at` trong Table Editor) → ô ở A trở lại trống mà không cần tải lại.

Nếu không thấy chấm xanh: kiểm tra 2 biến `NEXT_PUBLIC_SUPABASE_*`, khởi động lại dev server, và xem
tab Console của trình duyệt (F12).
