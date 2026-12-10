-- Lên lịch nhả đơn chờ thanh toán quá 15 phút, chạy mỗi phút bằng pg_cron trên Supabase.
-- Chạy MỘT LẦN trong Supabase Dashboard → SQL Editor, sau khi:
--   1. Đã bật extension pg_cron (Database → Extensions → pg_cron → Enable).
--   2. Đã chạy migration (npm run db:migrate) để có hàm public.expire_pending_bookings().
-- Chạy lại cũng không sao: cron.schedule cùng tên sẽ cập nhật lịch cũ.

SELECT cron.schedule(
  'expire-pending-bookings',          -- tên lịch
  '* * * * *',                        -- mỗi phút
  $$SELECT public.expire_pending_bookings()$$
);

-- Kiểm tra lịch đã có:
--   SELECT jobid, jobname, schedule, active FROM cron.job;
-- Xem 10 lần chạy gần nhất (cột status = 'succeeded'):
--   SELECT jobid, status, return_message, start_time
--   FROM cron.job_run_details ORDER BY start_time DESC LIMIT 10;
-- Tắt lịch nếu cần:
--   SELECT cron.unschedule('expire-pending-bookings');
