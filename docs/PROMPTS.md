# Prompt từng bước

> **Phạm vi đồ án:** dự án dừng ở bước 16. Các bước 15, 17 và 18 không làm; mục quản trị tương ứng
> (Lịch sân, Đơn đặt, Nhật ký) đã gỡ khỏi giao diện. Nội dung các bước này giữ lại để tham khảo.

Cách dùng:

- Làm **đúng thứ tự**, mỗi lần gửi **một prompt**. Xong một bước thì tự chạy thử, đọc lại code, **commit**, rồi mới sang bước sau.
- Mỗi prompt đã có sẵn câu "đọc `docs/SPEC.md`", nên bạn có thể mở phiên mới cho mỗi bước mà Claude vẫn nắm đủ bối cảnh.
- Muốn đổi quy tắc nghiệp vụ thì sửa `docs/SPEC.md` trước.
- Phần trong `[...]` là chỗ bạn tự điền.

---

## Giai đoạn 0: Chuẩn bị (bạn tự làm, không cần prompt)

1. Cài Node.js LTS, Git, tạo repo GitHub trống.
2. Tạo project **Supabase** (region Singapore), lấy chuỗi kết nối pooled (cổng 6543) và direct (cổng 5432).
3. Đăng ký tài khoản **VNPay sandbox** (sandbox.vnpayment.vn) để lấy `TMN_CODE` và `HASH_SECRET`.
4. Đăng ký **Resend** lấy API key (cần ngay từ bước 3 để gửi mail xác nhận). Khi chưa có tên miền riêng, Resend chỉ gửi được tới email của chính bạn: đủ để tự test, nhưng muốn gửi cho người khác thì phải xác minh một tên miền.

Bạn có thể làm dần: bước nào cần khóa nào thì prompt của bước đó sẽ nhắc.

---

## Bước 1: Khởi tạo dự án và khung giao diện

```
Đọc docs/SPEC.md. Khởi tạo dự án Next.js (App Router, TypeScript, src/ directory) ngay trong thư mục hiện tại theo đúng công nghệ ở mục 4.

Làm:
- Cài Tailwind, shadcn/ui, next-themes, lucide-react, ESLint + Prettier, Vitest (có 1 test mẫu chạy được).
- Thiết kế hệ màu phong cách thể thao, hiện đại, có cả light và dark mode; nút chuyển theme trên header.
- Layout chung: header (logo, menu: Trang chủ, Sân, Đặt sân, nút Đăng nhập), footer, layout responsive cho mobile.
- Trang chủ tĩnh: hero, 3 thẻ môn (cầu lông, tennis, pickleball), mục "Cách đặt sân" 3 bước. Dữ liệu tạm hardcode.
- Font hỗ trợ tiếng Việt tốt. Toàn bộ chữ trên giao diện bằng tiếng Việt.
- File .env.example liệt kê trước các biến môi trường sẽ cần, README ngắn hướng dẫn chạy.
- Script npm: dev, build, lint, test, format.

Không làm: database, đăng nhập, logic đặt sân.
Xong thì chạy lint, test, build phải pass, rồi tóm tắt cấu trúc thư mục.
```

## Bước 2: Database, schema và dữ liệu mẫu

```
Đọc docs/SPEC.md (mục 5 và 6). Kết nối Prisma với Supabase PostgreSQL và tạo schema.

Làm:
- Prisma schema cho tất cả bảng ở mục 5 (dùng DATABASE_URL pooled + DIRECT_URL cho migrate). Thêm index hợp lý (Booking theo courtId + startAt, userId + status).
- Migration SQL thủ công: bật extension btree_gist và tạo constraint booking_no_overlap đúng như mục 6.
- Tạo src/lib/db.ts (Prisma client singleton) và src/lib/time.ts (các hàm ngày giờ theo Asia/Ho_Chi_Minh, có unit test).
- Seed: 1 tài khoản admin (email/mật khẩu lấy từ biến môi trường), 3 khách mẫu, 30 sân (mỗi môn 10, có mô tả, ảnh placeholder), bảng giá mẫu cho cả 3 môn (cao điểm 17:00-22:00, cuối tuần đắt hơn, ngày lễ đắt nhất), vài ngày lễ, vài đơn mẫu.
- Viết 1 test tích hợp chứng minh constraint chặn được 2 đơn chồng giờ trên cùng sân, nhưng cho phép khi đơn cũ là EXPIRED.

Các biến tôi đã có: [dán DATABASE_URL, DIRECT_URL hoặc ghi "chưa có, hướng dẫn tôi lấy"].
Xong thì hướng dẫn tôi chạy migrate + seed và mở Prisma Studio kiểm tra.
```

## Bước 3: Đăng nhập, đăng ký, xác nhận email, phân quyền

```
Đọc docs/SPEC.md (mục 2, 3.8 và bảng User, AuthToken ở mục 5). Làm xác thực bằng Auth.js v5.

Làm:
- Đăng ký bằng email + mật khẩu (băm bằng bcrypt), đăng nhập email/mật khẩu (chỉ dùng Credentials provider, không có OAuth). Session JWT có id và role.
- Trang /dang-nhap, /dang-ky với form react-hook-form + zod, thông báo lỗi tiếng Việt.
- Xác nhận email: đăng ký xong thì tạo token ngẫu nhiên (chỉ lưu bản băm SHA-256 trong AuthToken), gửi mail chứa link /xac-nhan-email?token=... qua Resend (module src/lib/email.ts, template React Email tiếng Việt). Link hiệu lực 24 giờ, dùng một lần. Trang xác nhận báo thành công / hết hạn / không hợp lệ.
- Chưa xác nhận email thì đăng nhập bị từ chối với thông báo rõ ràng, kèm nút "Gửi lại mail xác nhận" (giới hạn 1 lần mỗi 60 giây cho mỗi email).
- Quên mật khẩu: trang /quen-mat-khau gửi link /dat-lai-mat-khau?token=... (hiệu lực 1 giờ, dùng một lần). Đặt lại xong thì vô hiệu các token đặt lại cũ. Không tiết lộ email có tồn tại hay không.
- Trong môi trường dev, nếu chưa cấu hình RESEND_API_KEY thì in link ra console thay vì gửi mail.
- Cập nhật seed: tài khoản mẫu đã xác nhận email.
- Middleware: /admin/* chỉ ADMIN; /tai-khoan/* và hành động đặt sân cần đăng nhập; các trang xem sân thì ai cũng vào được.
- Hàm tiện ích phía server: requireUser(), requireAdmin() dùng cho server actions và route handlers.
- Header hiển thị avatar + menu (Lịch sử đặt sân, Đăng xuất; với admin thêm "Quản trị").
- Trang /tai-khoan cho khách sửa tên, số điện thoại.
- Test cho requireAdmin, schema zod đăng ký, và luồng token: hợp lệ, hết hạn, dùng lần 2, sai token, đăng nhập khi chưa xác nhận.

Cho tôi biết cần điền những biến môi trường nào (gồm AUTH_SECRET, RESEND_API_KEY, EMAIL_FROM, APP_URL).
```

## Bước 4: Deploy sớm lên Vercel

```
Hướng dẫn tôi deploy bản hiện tại lên Vercel từng bước: kết nối repo GitHub, khai báo biến môi trường, cấu hình prisma generate khi build, cập nhật APP_URL sang domain Vercel để link trong mail xác nhận trỏ đúng. Kiểm tra cấu hình hiện có xem có gì sẽ lỗi khi chạy trên Vercel (serverless, múi giờ UTC, connection pool) và sửa trước khi tôi deploy.
```

## Bước 5: Trang danh sách và chi tiết sân

```
Đọc docs/SPEC.md. Làm các trang xem sân, dữ liệu thật từ database.

Làm:
- /san: danh sách sân dạng thẻ, lọc theo môn (tab), chỉ hiện sân isActive. Mỗi thẻ: ảnh, tên, môn, trong nhà/ngoài trời, giá "từ ... đ/giờ", điểm đánh giá trung bình.
- /san/[id]: chi tiết sân (gallery ảnh, mô tả, tiện ích, bảng giá theo loại ngày và khung giờ, danh sách đánh giá), nút "Đặt sân này".
- Trang chủ thay dữ liệu hardcode bằng dữ liệu thật.
- Dùng Server Components, có loading skeleton, trang 404 cho sân không tồn tại, metadata SEO.

Không làm: lịch trống, đặt sân.
```

## Bước 6: Bộ tính giá

```
Đọc docs/SPEC.md mục 3.2. Viết module tính giá thuần (không phụ thuộc UI) tại src/lib/pricing.ts.

Yêu cầu:
- Input: sân (môn, id), startAt, endAt, danh sách PriceRule, danh sách ngày lễ. Output: tổng tiền và chi tiết từng ô 30 phút (để hiển thị cho khách).
- Giá riêng của sân ưu tiên hơn giá chung của môn. Ngày lễ ưu tiên hơn cuối tuần.
- Báo lỗi rõ ràng nếu có ô 30 phút không có quy tắc giá nào khớp.
- Hàm getPriceQuote() phía server lấy dữ liệu từ DB rồi gọi hàm thuần.
- Unit test đầy đủ: ngày thường, cuối tuần, ngày lễ, đơn vắt qua ranh giới cao điểm, giá riêng của sân, thiếu quy tắc giá, múi giờ (đơn 07:00 giờ Việt Nam = 00:00 UTC).
```

## Bước 7: Lịch trống dạng lưới và tìm kiếm

```
Đọc docs/SPEC.md mục 3.1. Làm trang /dat-san hiển thị lịch trống.

Làm:
- Bộ lọc: môn, ngày (hôm nay đến +7 ngày), khoảng giờ mong muốn, khoảng giá. Lưu bộ lọc trên URL query.
- Lưới: hàng là các sân của môn đã chọn, cột là các ô 30 phút từ 07:00 đến 22:00. Ô có 3 trạng thái: trống, đã đặt / đang giữ, bị khóa. Ô đã qua giờ hoặc còn dưới 1 giờ nữa thì làm mờ.
- Đơn PENDING_PAYMENT đã quá expiresAt coi như trống.
- Khách bấm kéo chọn liên tiếp các ô trống trên cùng một sân (tối thiểu 1, tối đa 4 ô), hiện panel tóm tắt: sân, giờ, thời lượng, giá (dùng bộ tính giá bước 6), nút "Tiếp tục".
- Chưa đăng nhập bấm "Tiếp tục" thì chuyển sang đăng nhập rồi quay lại đúng lựa chọn.
- Route API GET /api/availability?sport=&date= trả về dữ liệu lưới, có test.
- Lưới dùng tốt trên mobile (cuộn ngang, cột tên sân cố định).

Không làm: tạo đơn (bước 8), realtime (bước 10).
```

## Bước 8: Tạo đơn đặt sân và giữ chỗ 15 phút

```
Đọc docs/SPEC.md mục 3.1, 3.3 và 6. Làm tạo đơn đặt sân.

Làm:
- Trang /dat-san/xac-nhan: hiện lại thông tin, chi tiết giá, chính sách hủy (nêu rõ nếu đơn nằm trong 24 giờ tới thì sẽ không hủy được), checkbox đồng ý, nút "Thanh toán".
- Server action createBooking theo đúng quy trình transaction ở mục 6.3: kiểm tra toàn bộ quy tắc 3.1 (bước 30 phút, 30 phút-2 giờ, 07:00-22:00, tối đa 7 ngày, tối thiểu 1 giờ, tối đa 3 đơn hoạt động, sân đang hoạt động, không trùng CourtBlock), tính giá ở server (không tin giá từ client), tạo Booking PENDING_PAYMENT với expiresAt = now + 15 phút và mã đơn ngắn dễ đọc.
- Bắt lỗi 23P01 thành thông báo "Khung giờ vừa có người đặt, vui lòng chọn giờ khác".
- Tạo module src/lib/audit.ts (ghi AuditLog) và dùng nó ở đây.
- SQL cho pg_cron chạy mỗi phút chuyển PENDING_PAYMENT quá hạn sang EXPIRED; hướng dẫn tôi bật trên Supabase.
- Test tích hợp: từng quy tắc bị vi phạm; 2 request đồng thời cùng giờ cùng sân chỉ 1 cái thành công; khách thứ 4 đơn bị chặn; đơn hết hạn không chặn đơn mới.

Không làm: VNPay (bước 9). Tạm thời nút "Thanh toán" chuyển tới trang chi tiết đơn có đồng hồ đếm ngược 15 phút.
```

## Bước 9: Thanh toán VNPay sandbox

```
Đọc docs/SPEC.md mục 3.3. Tích hợp VNPay sandbox.

Làm:
- src/lib/vnpay.ts: tạo URL thanh toán, ký và kiểm tra chữ ký HMAC-SHA512 đúng tài liệu VNPay, có unit test cho phần ký.
- Tạo Payment khi khách bấm thanh toán (txnRef duy nhất; mỗi lần thử lại tạo txnRef mới). Không cho thanh toán đơn đã hết hạn.
- Route IPN /api/payments/vnpay/ipn: kiểm tra chữ ký, số tiền, trạng thái; xử lý idempotent (nhận trùng không lỗi); cập nhật Payment và Booking -> CONFIRMED trong transaction; trả đúng mã phản hồi VNPay yêu cầu.
- Trường hợp đơn đã EXPIRED nhưng tiền vẫn về: đánh dấu để admin hoàn tiền (CANCELLED_REFUND_PENDING) và ghi AuditLog.
- Trang return /thanh-toan/ket-qua chỉ hiển thị kết quả (đọc trạng thái từ DB), không cập nhật trạng thái thanh toán.
- Hướng dẫn tôi test IPN khi chạy local (ngrok) và các thẻ test của VNPay sandbox.

Biến môi trường: VNPAY_TMN_CODE, VNPAY_HASH_SECRET, VNPAY_URL, VNPAY_RETURN_URL.
```

## Bước 10: Cập nhật lịch thời gian thực

```
Đọc docs/SPEC.md mục 4 (Realtime). Dùng Supabase Realtime Broadcast để lưới /dat-san tự cập nhật.

Làm:
- Mỗi khi có đơn được tạo, xác nhận, hết hạn, hủy, dời giờ, hoặc có CourtBlock mới: server gửi broadcast lên kênh theo môn + ngày (ví dụ availability:BADMINTON:2026-12-20). Gom vào một hàm notifyAvailabilityChanged() để gọi từ mọi chỗ.
- Đơn hết hạn do pg_cron: dùng trigger DB hoặc cách khác hợp lý để vẫn phát được thông báo; giải thích lựa chọn.
- Client subscribe kênh tương ứng với bộ lọc hiện tại, nhận tin thì tải lại dữ liệu lưới; nếu ô khách đang chọn vừa bị người khác đặt thì bỏ chọn và báo cho khách.
- Không đưa khóa service role ra client.

Hướng dẫn tôi mở 2 trình duyệt để kiểm tra.
```

## Bước 11: Lịch sử đặt sân và hủy đơn

```
Đọc docs/SPEC.md mục 3.4. Làm phần tài khoản khách.

Làm:
- /tai-khoan/don-dat: danh sách đơn chia tab (Sắp tới, Đã qua, Đã hủy/hoàn tiền), phân trang. Chi tiết đơn: thông tin sân, giờ, giá, trạng thái thanh toán, lịch sử trạng thái.
- Nút "Thanh toán tiếp" cho đơn PENDING_PAYMENT còn hạn.
- Nút "Hủy đơn" chỉ hiện và chỉ được chấp nhận ở server khi còn ít nhất 24 giờ trước giờ bắt đầu; hộp thoại xác nhận nêu rõ tiền sẽ được admin hoàn thủ công. Hủy -> CANCELLED_REFUND_PENDING, nhả sân, ghi AuditLog, phát realtime.
- Test: hủy đúng 24 giờ trước (được), 23 giờ 59 phút trước (không được), hủy đơn của người khác (bị chặn).
```

## Bước 12: Thông báo trong hệ thống và email

```
Đọc docs/SPEC.md mục 3.6. Làm thông báo.

Làm:
- Module src/lib/notify.ts: một hàm nhận sự kiện, tạo Notification trong DB và gửi email bằng src/lib/email.ts đã có từ bước 3. Lỗi gửi email không được làm hỏng nghiệp vụ chính (ghi log là đủ).
- Template email bằng React Email, tiếng Việt, đúng phong cách thương hiệu: đặt sân thành công, thanh toán thất bại/hết hạn, hủy đơn, đã hoàn tiền.
- Admin nhận thông báo trong hệ thống khi có đơn mới được thanh toán và khi có yêu cầu hoàn tiền.
- Chuông thông báo trên header: số chưa đọc, dropdown danh sách, đánh dấu đã đọc, bấm vào đi tới đơn liên quan.
- Gắn notify vào các chỗ đã làm ở bước 8, 9, 11.
```

## Bước 13: Đánh giá sân

```
Đọc docs/SPEC.md mục 3.5. Làm đánh giá.

Làm:
- Với đơn CONFIRMED đã kết thúc và chưa đánh giá: nút "Đánh giá" trong lịch sử đơn, form chọn sao 1-5 + bình luận.
- Hiển thị đánh giá ở trang chi tiết sân (điểm trung bình, phân bố sao, danh sách có phân trang). Điểm trung bình hiện trên thẻ sân.
- Kiểm tra quyền ở server: đúng chủ đơn, đơn đã chơi xong, mỗi đơn 1 đánh giá.
- Đánh giá bị admin ẩn thì không hiện và không tính vào điểm trung bình (phần ẩn làm trong trang admin ở bước 14).
```

## Bước 14: Admin, quản lý sân, giá, ngày lễ, khóa sân, đánh giá

```
Đọc docs/SPEC.md mục 3.7. Dựng khu vực quản trị /admin.

Làm:
- Layout admin có sidebar: Tổng quan, Lịch sân, Đơn đặt, Sân, Bảng giá, Ngày lễ, Khóa sân, Đánh giá, Báo cáo, Nhật ký.
- CRUD sân (upload ảnh lên Supabase Storage, ẩn/hiện sân; không xóa cứng sân đã có đơn).
- CRUD bảng giá theo môn và theo sân, có cảnh báo khi các khung giờ chồng nhau hoặc để hở khoảng 07:00-22:00.
- CRUD ngày lễ.
- Khóa sân theo khoảng thời gian; nếu khoảng khóa trùng đơn đã xác nhận thì cảnh báo và liệt kê các đơn đó.
- Ẩn/hiện đánh giá.
- Mọi thao tác ghi AuditLog. Các trang Lịch sân, Báo cáo, Nhật ký để placeholder.
```

## Bước 15: Admin, lịch timeline, kéo thả, tạo đơn hộ, hoàn tiền (không làm)

```
Đọc docs/SPEC.md mục 3.3, 3.4, 3.7 và 6. Làm phần vận hành đơn cho admin.

Làm:
- /admin/lich: timeline theo ngày, trục dọc là sân (lọc theo môn), trục ngang 07:00-22:00, khối màu theo trạng thái đơn và khóa sân. Dùng @dnd-kit kéo thả để dời đơn sang giờ khác hoặc sân khác cùng môn; server kiểm tra lại toàn bộ quy tắc trùng lịch như mục 6; thất bại thì khối quay về chỗ cũ kèm thông báo. Tự cập nhật bằng realtime.
- Bấm vào khối: xem chi tiết đơn, hủy đơn bởi admin.
- Tạo đơn hộ khách: chọn ô trống trên timeline -> chọn khách có sẵn hoặc nhập tên + số điện thoại -> thanh toán CASH -> CONFIRMED ngay. Admin được bỏ qua giới hạn "tối thiểu 1 giờ" và "tối đa 3 đơn", nhưng không bỏ qua chống trùng.
- /admin/don-dat: bảng đơn có lọc theo trạng thái, ngày, môn, tìm theo mã đơn/tên/số điện thoại; tab "Chờ hoàn tiền" với nút xác nhận đã hoàn tiền (ghi chú mã giao dịch hoàn) -> REFUNDED + gửi thông báo.
- Mọi thao tác ghi AuditLog, gửi thông báo cho khách liên quan, có test cho dời đơn và tạo đơn hộ.
```

## Bước 16: Báo cáo, thống kê, xuất file

```
Đọc docs/SPEC.md mục 3.7. Làm /admin/bao-cao và trang tổng quan /admin.

Làm:
- Chọn khoảng thời gian và môn. Chỉ tính đơn CONFIRMED (và đơn đã hoàn tiền thì trừ ra khỏi doanh thu).
- Chỉ số: doanh thu theo ngày và theo tháng (biểu đồ cột), tỉ lệ lấp đầy (giờ đã đặt / tổng giờ mở cửa trừ giờ khóa) theo sân và theo môn, heatmap giờ cao điểm (thứ trong tuần x giờ), top 10 khách thân thiết (số lượt, tổng chi).
- Query tổng hợp bằng SQL ở server, có test với dữ liệu mẫu cố định.
- Xuất Excel (exceljs, mỗi nhóm chỉ số một sheet) và PDF (@react-pdf/renderer, có font tiếng Việt).
- Trang /admin hiển thị nhanh: doanh thu hôm nay, số đơn hôm nay, đơn chờ hoàn tiền, đơn sắp diễn ra.
```

## Bước 17: Trang nhật ký thao tác (không làm)

```
Đọc docs/SPEC.md mục 3.7. Làm /admin/nhat-ky: bảng AuditLog có lọc theo người thực hiện, loại đối tượng, hành động, khoảng thời gian; xem chi tiết hiển thị so sánh before/after dễ đọc. Rà lại toàn bộ code xem còn chỗ nào thay đổi dữ liệu quan trọng mà chưa ghi AuditLog thì bổ sung.
```

## Bước 18: Kiểm thử E2E, rà soát và hoàn thiện (không làm)

```
Đọc docs/SPEC.md. Hoàn thiện trước khi nộp.

Làm:
- Playwright E2E cho các luồng chính: khách đăng ký -> xác nhận email (đọc link từ DB hoặc log dev) -> đăng nhập -> chọn sân -> tạo đơn -> (giả lập IPN VNPay thành công) -> thấy đơn trong lịch sử -> hủy; admin tạo đơn hộ và dời đơn trên timeline.
- Rà soát bảo mật: kiểm tra quyền ở mọi server action và route API, validate zod mọi input, không lộ khóa bí mật ra client, rate limit cho đăng nhập và tạo đơn.
- Rà giao diện: responsive mobile, dark mode ở mọi trang, trạng thái loading/lỗi/rỗng, trang 404 và 500 tiếng Việt.
- Cập nhật README: kiến trúc, cách chạy, biến môi trường, tài khoản demo, ảnh chụp màn hình.
- Chạy lint, test, build; liệt kê những gì còn thiếu so với SPEC.
```

---

## Gợi ý khi làm

- Sau mỗi bước, nếu kết quả chưa ưng thì sửa ngay trong cùng phiên, đừng dồn sang bước sau.
- Giảng viên thường hỏi kỹ phần **chống đặt trùng** (bước 2, 8) và **xác thực IPN thanh toán** (bước 9). Hãy nhờ Claude giải thích kỹ hai phần này để bạn tự trình bày được.
- Muốn có tài liệu báo cáo (use case, ERD, sequence diagram) thì thêm một prompt riêng sau bước 2 và sau bước 9.
