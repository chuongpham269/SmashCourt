# Thanh toán VNPay sandbox

SmashCourt dùng **VNPay PAY v2.1.0, môi trường sandbox** (thử nghiệm, không trừ tiền thật).

## Luồng thanh toán

1. Khách bấm **Thanh toán qua VNPay** ở trang đơn → máy chủ tạo một `Payment` (trạng thái `PENDING`,
   mã `txnRef` mới cho mỗi lần thử) và chuyển khách sang trang VNPay.
2. Khách thanh toán trên VNPay.
3. **VNPay gọi IPN** `GET /api/payments/vnpay/ipn` tới máy chủ (máy chủ VNPay → máy chủ mình). Đây là
   nơi **duy nhất** cập nhật trạng thái: kiểm tra chữ ký, mã giao dịch, số tiền rồi chuyển đơn sang
   `CONFIRMED`.
4. VNPay chuyển trình duyệt của khách về `/thanh-toan/ket-qua`. Trang này **chỉ đọc** trạng thái từ
   database (nếu IPN chưa về thì hiện "Đang chờ VNPay xác nhận" và tự tải lại).

| Trường hợp                                 | Kết quả                                                           |
| ------------------------------------------ | ----------------------------------------------------------------- |
| Thanh toán thành công                      | Đơn `CONFIRMED`                                                   |
| Khách hủy / thẻ lỗi                        | Giao dịch `FAILED`, đơn vẫn chờ thanh toán, khách thử lại được    |
| Tiền về sau khi đơn đã hết hạn (`EXPIRED`) | Đơn `CANCELLED_REFUND_PENDING` để admin hoàn tiền, có ghi nhật ký |
| Khách trả 2 lần cho cùng đơn               | Đơn giữ `CONFIRMED`, nhật ký `payment.needs_refund`               |
| VNPay gửi lại IPN đã xử lý                 | Trả `02 Order already confirmed`, không đổi gì                    |

## Bước 1: Đăng ký tài khoản sandbox

1. Mở trang đăng ký merchant sandbox của VNPay: <https://sandbox.vnpayment.vn/devreg/> và điền thông tin.
   Ô "URL website" có thể điền `https://smash-court-taupe.vercel.app`.
2. VNPay gửi email gồm:
   - **vnp_TmnCode** (mã website, 8 ký tự)
   - **vnp_HashSecret** (khóa bí mật để ký)
   - Tài khoản đăng nhập trang quản trị merchant sandbox: <https://sandbox.vnpayment.vn/merchantv2/>

> `vnp_HashSecret` là bí mật: chỉ điền vào `.env.local` và Vercel, **không dán vào chat, không commit**.

## Bước 2: Điền biến môi trường

Trong `.env.local` (máy bạn):

```bash
VNPAY_TMN_CODE=<mã trong email>
VNPAY_HASH_SECRET=<khóa trong email>
VNPAY_URL=https://sandbox.vnpayment.vn/paymentv2/vpcpay.html
VNPAY_RETURN_URL=http://localhost:3000/thanh-toan/ket-qua
```

Trên Vercel (Settings → Environment Variables, môi trường Production), thêm 4 biến trên, nhưng
`VNPAY_RETURN_URL=https://smash-court-taupe.vercel.app/thanh-toan/ket-qua` (hoặc bỏ trống: máy chủ tự
dùng domain của ứng dụng). Nhớ **không có dấu ngoặc kép** quanh giá trị. Thêm xong thì Redeploy.

## Bước 3: Khai báo URL IPN

IPN URL **không gửi kèm mỗi giao dịch** mà khai báo một lần trong trang quản trị merchant sandbox
(<https://sandbox.vnpayment.vn/merchantv2/> → mục cấu hình IPN URL của website/terminal). Nếu giao diện
không có mục này, gửi email cho hỗ trợ kỹ thuật VNPay (địa chỉ trong email đăng ký) kèm mã TmnCode và
IPN URL để họ cấu hình.

- Bản chạy thật trên Vercel: `https://smash-court-taupe.vercel.app/api/payments/vnpay/ipn`
- Khi test ở máy bạn: URL ngrok (bước 4).

Mỗi TmnCode chỉ có **một** IPN URL. Đổi sang ngrok để test local thì nhớ đổi lại URL Vercel sau đó.

## Bước 4: Test IPN khi chạy ở máy (ngrok)

VNPay không gọi được `localhost`, nên cần một đường hầm HTTPS công khai:

1. Cài ngrok: <https://ngrok.com/download>, đăng ký tài khoản miễn phí, chạy lệnh `ngrok config add-authtoken <token>`
   (token lấy trong trang ngrok của bạn).
2. Chạy ứng dụng: `npm run dev`
3. Ở cửa sổ terminal khác: `ngrok http 3000` → ngrok in ra địa chỉ dạng
   `https://ab12-34-56.ngrok-free.app`.
4. Khai báo IPN URL = `https://ab12-34-56.ngrok-free.app/api/payments/vnpay/ipn` (bước 3).
5. Đặt sân, bấm thanh toán, dùng thẻ test bên dưới. Trong terminal `npm run dev` sẽ thấy dòng
   `GET /api/payments/vnpay/ipn ... 200`; trang ngrok <http://127.0.0.1:4040> cho xem chi tiết request.

Không có ngrok thì thanh toán vẫn chạy, nhưng IPN không về: trang kết quả dừng ở "Đang chờ VNPay xác
nhận" và đơn hết hạn sau 15 phút. Đó là hành vi đúng.

**Thử IPN bằng tay** (không cần VNPay): mở trực tiếp
`http://localhost:3000/api/payments/vnpay/ipn?vnp_TxnRef=abc` sẽ nhận
`{"RspCode":"97","Message":"Invalid signature"}`, chứng tỏ route đang chạy và từ chối chữ ký sai
(nếu nhận `99` thì là chưa điền `VNPAY_TMN_CODE`/`VNPAY_HASH_SECRET`).

## Thẻ test (sandbox)

Theo trang demo của VNPay (<https://sandbox.vnpayment.vn/apis/vnpay-demo/>). Chọn phương thức
"Thẻ nội địa và tài khoản ngân hàng", ngân hàng **NCB**:

| Số thẻ              | Tên chủ thẻ  | Ngày phát hành | OTP    | Kết quả            |
| ------------------- | ------------ | -------------- | ------ | ------------------ |
| 9704198526191432198 | NGUYEN VAN A | 07/15          | 123456 | Thành công         |
| 9704195798459170488 | NGUYEN VAN A | 07/15          |        | Không đủ số dư     |
| 9704192181368742    | NGUYEN VAN A | 07/15          |        | Thẻ chưa kích hoạt |
| 9704193370791314    | NGUYEN VAN A | 07/15          |        | Thẻ bị khóa        |

Ở trang VNPay bấm **Hủy thanh toán** để thử trường hợp khách hủy (mã 24).

## Kiểm tra sau khi thanh toán

- Trang `/tai-khoan/don-dat/<mã đơn>` hiện "Đã xác nhận".
- Supabase → Table Editor → `payments`: dòng có `status = SUCCESS`, `provider_txn_no` là mã giao dịch VNPay.
- Bảng `audit_logs`: có `payment.success` và `booking.confirm`.
