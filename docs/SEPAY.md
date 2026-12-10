# Thanh toán chuyển khoản: VietQR + SePay (miễn phí)

Khách bấm **Chuyển khoản qua mã QR** ở trang đơn → trang `/thanh-toan/chuyen-khoan/<mã đơn>` hiện
mã VietQR có sẵn số tiền và nội dung (mã đơn, ví dụ `SC7KQ2M9`) → khách quét bằng app ngân hàng →
SePay thấy tiền vào tài khoản và gọi webhook `POST /api/payments/sepay/webhook` → đơn tự xác nhận,
trang của khách tự chuyển sang "Đã nhận tiền".

- Mã QR do server tự tạo theo chuẩn VietQR (NAPAS), không gọi dịch vụ ngoài, không mất phí.
- SePay gói **FREE**: 0đ, 50 giao dịch/tháng, có webhook (vượt 50 thì bị tính phí thêm).
- Xử lý: đủ tiền → xác nhận; chuyển thiếu → không xác nhận, báo admin hoàn; tiền về sau khi đơn hết
  hạn → chờ hoàn tiền; chuyển 2 lần → báo admin hoàn khoản thừa; nội dung không có mã đơn → ghi
  nhật ký `payment.unmatched` để đối soát. SePay gửi trùng giao dịch thì chỉ ghi một lần.

## Biến môi trường

| Biến                    | Ví dụ            | Ghi chú                                                                                                                        |
| ----------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `VIETQR_BANK`           | `MB`             | Mã ngân hàng: `VCB`, `VIETINBANK`, `BIDV`, `MB`, `ACB`, `VPB`, `TPB`, `STB`, `MSB`, `OCB`, `KLB`, `SHINHAN` (hoặc mã BIN 6 số) |
| `VIETQR_ACCOUNT_NO`     | `0123456789`     | Số tài khoản nhận tiền (đã liên kết với SePay)                                                                                 |
| `VIETQR_ACCOUNT_NAME`   | `NGUYEN VAN A`   | Tên chủ tài khoản, không dấu                                                                                                   |
| `SEPAY_WEBHOOK_API_KEY` | chuỗi ngẫu nhiên | Khóa xác thực webhook, phải giống ô API Key khi tạo webhook trên SePay                                                         |

Thiếu một trong bốn biến thì nút chuyển khoản tự ẩn. Điền thẳng vào `.env.local` (máy) và
Vercel → Settings → Environment Variables (rồi Redeploy). Tạo khóa ngẫu nhiên bằng:

```powershell
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
```

## Bước 1: Tài khoản SePay

1. Đăng ký tại <https://my.sepay.vn> (gói FREE).
2. Liên kết tài khoản ngân hàng nhận tiền (một trong 12 ngân hàng ở bảng trên).

## Bước 2: Thử bằng Test Mode (không mất tiền thật)

SePay có **Test Mode** với giao dịch giả lập, không ảnh hưởng tài khoản thật.

1. Bật **Test Mode** ở thanh bên trái của my.sepay.vn (cần quyền Admin/Developer).
   Test Mode có tài khoản ngân hàng và webhook riêng, phải cấu hình lại ở chế độ này.
2. Vào **WebHooks → Thêm webhook**:
   - URL: `https://<domain-vercel>/api/payments/sepay/webhook` (SePay không gọi được `localhost`).
   - Sự kiện: tiền vào. Xác thực: **API Key**, dán giá trị `SEPAY_WEBHOOK_API_KEY`.
   - Có thể bật "thử lại khi lỗi" để SePay gửi lại khi web trả lỗi.
3. Đặt một đơn trên web, bấm **Chuyển khoản qua mã QR**, ghi lại số tiền và mã đơn.
4. Vào **Giao dịch → Mô phỏng giao dịch**: chọn tài khoản, nhập đúng số tiền, nội dung là mã đơn,
   gửi. Trang chuyển khoản của khách sẽ tự chuyển sang "Đã nhận tiền" sau vài giây.
5. Xem lịch sử gọi webhook ở <https://my.sepay.vn/webhookslog> (gửi lại được nếu lỗi).

## Bước 3: Chạy thật

Tắt Test Mode, tạo webhook giống bước 2 ở chế độ thường. Khách chuyển khoản thật bằng mã QR là đơn
tự xác nhận.

(Tùy chọn) Trong **Công ty → Cấu hình chung → Cấu trúc mã thanh toán**, đặt tiền tố `SC` để SePay
tự tách mã đơn vào trường `code`. Không bắt buộc: web tự tìm mã đơn trong nội dung chuyển khoản.
