-- Cách khuyên dùng (từ bước 12): mỗi phút pg_cron gọi route /api/cron/expire-bookings của web.
-- Route này nhả đơn quá hạn VÀ gửi thông báo + email "hết hạn giữ chỗ" cho khách.
-- (File pg-cron-expire-bookings.sql cũ chỉ nhả đơn bằng SQL, không gửi được thông báo/email.)
--
-- Chuẩn bị:
--   1. Bật extension pg_cron VÀ pg_net (Database → Extensions).
--   2. Tạo một chuỗi bí mật ngẫu nhiên (ví dụ chạy: node -e "console.log(crypto.randomUUID())"),
--      đặt làm CRON_SECRET trên Vercel (Settings → Environment Variables) rồi Redeploy.
--   3. Thay 2 chỗ <...> bên dưới: domain web và CRON_SECRET. ĐỪNG commit file đã điền bí mật.
--   4. Chạy MỘT LẦN trong SQL Editor. Chạy lại cũng được: cùng tên lịch thì lịch cũ được cập nhật.

-- Bỏ lịch cũ chạy thuần SQL (nếu đã tạo ở bước 8), để đơn quá hạn đi qua web và được báo cho khách.
SELECT cron.unschedule('expire-pending-bookings')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'expire-pending-bookings');

SELECT cron.schedule(
  'expire-pending-bookings-app',
  '* * * * *',
  $$
  SELECT net.http_post(
    url := 'https://<domain-cua-ban>.vercel.app/api/cron/expire-bookings',
    headers := jsonb_build_object(
      'Authorization', 'Bearer <CRON_SECRET>',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);

-- Kiểm tra lịch:            SELECT jobname, schedule, active FROM cron.job;
-- Kết quả gọi gần nhất:     SELECT status_code, content, created FROM net._http_response
--                           ORDER BY created DESC LIMIT 5;   -- mong đợi 200 và {"expired":0}
-- 401 nghĩa là CRON_SECRET trên Vercel và trong lịch không khớp.
-- Quay về cách cũ:          SELECT cron.unschedule('expire-pending-bookings-app');
--                           rồi chạy lại docs/sql/pg-cron-expire-bookings.sql
