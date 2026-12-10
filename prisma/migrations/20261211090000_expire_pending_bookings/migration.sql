-- Hàm chuyển các đơn chờ thanh toán đã quá hạn (expires_at) sang EXPIRED và ghi nhật ký.
-- pg_cron gọi hàm này mỗi phút (xem docs/sql/pg-cron-expire-bookings.sql). Ngoài ra lúc tạo đơn,
-- ứng dụng cũng tự nhả đơn quá hạn của sân đó ngay trong transaction (src/lib/create-booking.ts),
-- nên dù cron chậm vài chục giây thì khách vẫn đặt được.
CREATE OR REPLACE FUNCTION public.expire_pending_bookings()
RETURNS integer
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  expired_count integer;
BEGIN
  WITH expired AS (
    UPDATE bookings
    SET status = 'EXPIRED', updated_at = now()
    WHERE status = 'PENDING_PAYMENT' AND expires_at <= now()
    RETURNING id
  ), logged AS (
    INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, before, after, created_at)
    SELECT gen_random_uuid(), NULL, 'booking.expire', 'booking', id::text,
           '{"status":"PENDING_PAYMENT"}'::jsonb, '{"status":"EXPIRED"}'::jsonb, now()
    FROM expired
    RETURNING 1
  )
  SELECT count(*) INTO expired_count FROM logged;
  RETURN expired_count;
END;
$$;

-- Supabase cho gọi mọi hàm trong schema public qua REST API (/rest/v1/rpc). Hàm này chỉ dành cho
-- cron và máy chủ, nên thu hồi quyền gọi của mọi vai trò khác.
REVOKE ALL ON FUNCTION public.expire_pending_bookings() FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION public.expire_pending_bookings() FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON FUNCTION public.expire_pending_bookings() FROM authenticated;
  END IF;
END $$;
