-- Cập nhật lịch thời gian thực (docs/SPEC.md mục 4): mỗi khi đơn đặt sân hoặc khóa sân thay đổi,
-- database gửi Supabase Realtime Broadcast lên kênh "availability:<MÔN>:<YYYY-MM-DD>".
--
-- Vì sao dùng trigger trong database (thay vì gọi từ code ứng dụng):
-- - Phủ MỌI đường làm thay đổi lịch: tạo đơn, IPN VNPay, hủy, admin dời giờ/khóa sân, và cả
--   pg_cron nhả đơn hết hạn (chạy trong database, không qua ứng dụng). Không sợ quên gọi.
-- - realtime.send() ghi vào bảng realtime.messages trong cùng transaction: transaction bị
--   rollback (ví dụ đặt trùng giờ) thì không có tin nào được gửi.
-- - Máy chủ ứng dụng không cần khóa service role của Supabase.
-- Tin nhắn chỉ có môn và ngày (không có thông tin khách); trình duyệt nhận tin thì tự tải lại lưới.

-- Hàm dùng chung: gửi một tin cho một môn + một ngày. Lỗi gửi tin chỉ ghi cảnh báo, không bao giờ
-- làm hỏng thao tác đặt sân.
CREATE OR REPLACE FUNCTION public.notify_availability_changed(p_sport text, p_date date)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  date_key text := to_char(p_date, 'YYYY-MM-DD');
BEGIN
  PERFORM realtime.send(
    jsonb_build_object('sport', p_sport, 'date', date_key),
    'changed',
    'availability:' || p_sport || ':' || date_key,
    false -- kênh công khai: khách chưa đăng nhập cũng xem lịch trống
  );
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'notify_availability_changed(%, %): %', p_sport, date_key, SQLERRM;
END;
$$;

-- ---- bookings -----------------------------------------------------------------
-- Trigger theo câu lệnh (FOR EACH STATEMENT) với bảng chuyển tiếp: pg_cron nhả 50 đơn cùng lúc
-- thì mỗi (môn, ngày) chỉ gửi 1 tin.
CREATE OR REPLACE FUNCTION public.bookings_notify_availability()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  r record;
BEGIN
  IF TG_OP = 'INSERT' THEN
    FOR r IN
      SELECT DISTINCT c.sport::text AS sport, (b.start_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS d
      FROM new_rows b JOIN courts c ON c.id = b.court_id
    LOOP
      PERFORM notify_availability_changed(r.sport, r.d);
    END LOOP;
  ELSIF TG_OP = 'DELETE' THEN
    FOR r IN
      SELECT DISTINCT c.sport::text AS sport, (b.start_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS d
      FROM old_rows b JOIN courts c ON c.id = b.court_id
    LOOP
      PERFORM notify_availability_changed(r.sport, r.d);
    END LOOP;
  ELSE
    -- UPDATE: chỉ báo khi trạng thái, giờ hoặc sân đổi; báo cả ngày cũ và ngày mới (dời giờ).
    FOR r IN
      WITH changed AS (
        SELECT o.court_id AS old_court, o.start_at AS old_start,
               n.court_id AS new_court, n.start_at AS new_start
        FROM new_rows n JOIN old_rows o ON o.id = n.id
        WHERE o.status IS DISTINCT FROM n.status
           OR o.start_at IS DISTINCT FROM n.start_at
           OR o.end_at IS DISTINCT FROM n.end_at
           OR o.court_id IS DISTINCT FROM n.court_id
      ), slots AS (
        SELECT old_court AS court_id, old_start AS start_at FROM changed
        UNION
        SELECT new_court, new_start FROM changed
      )
      SELECT DISTINCT c.sport::text AS sport, (s.start_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS d
      FROM slots s JOIN courts c ON c.id = s.court_id
    LOOP
      PERFORM notify_availability_changed(r.sport, r.d);
    END LOOP;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER bookings_availability_insert
  AFTER INSERT ON bookings REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.bookings_notify_availability();
CREATE TRIGGER bookings_availability_update
  AFTER UPDATE ON bookings REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.bookings_notify_availability();
CREATE TRIGGER bookings_availability_delete
  AFTER DELETE ON bookings REFERENCING OLD TABLE AS old_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.bookings_notify_availability();

-- ---- court_blocks (khóa sân có thể kéo dài nhiều ngày) ----------------------------
-- Báo mọi ngày mà khoảng [start_at, end_at) của khóa sân chạm tới.
CREATE OR REPLACE FUNCTION public.notify_block_range(p_court_id uuid, p_start timestamptz, p_end timestamptz)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  sport_code text;
  d date;
BEGIN
  SELECT sport::text INTO sport_code FROM courts WHERE id = p_court_id;
  IF sport_code IS NULL THEN RETURN; END IF;
  FOR d IN
    SELECT generate_series(
      (p_start AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
      ((p_end - interval '1 microsecond') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
      interval '1 day'
    )::date
  LOOP
    PERFORM notify_availability_changed(sport_code, d);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.court_blocks_notify_availability()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  r record;
BEGIN
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    FOR r IN SELECT DISTINCT court_id, start_at, end_at FROM new_rows LOOP
      PERFORM notify_block_range(r.court_id, r.start_at, r.end_at);
    END LOOP;
  END IF;
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    FOR r IN SELECT DISTINCT court_id, start_at, end_at FROM old_rows LOOP
      PERFORM notify_block_range(r.court_id, r.start_at, r.end_at);
    END LOOP;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER court_blocks_availability_insert
  AFTER INSERT ON court_blocks REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.court_blocks_notify_availability();
CREATE TRIGGER court_blocks_availability_update
  AFTER UPDATE ON court_blocks REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.court_blocks_notify_availability();
CREATE TRIGGER court_blocks_availability_delete
  AFTER DELETE ON court_blocks REFERENCING OLD TABLE AS old_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.court_blocks_notify_availability();

-- Supabase cho gọi mọi hàm trong schema public qua REST API (/rest/v1/rpc). Các hàm này chỉ dành
-- cho trigger: thu hồi quyền gọi để không ai gửi tin giả qua API.
DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.notify_availability_changed(text, date)',
    'public.notify_block_range(uuid, timestamptz, timestamptz)',
    'public.bookings_notify_availability()',
    'public.court_blocks_notify_availability()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', fn);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', fn);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', fn);
    END IF;
  END LOOP;
END $$;
