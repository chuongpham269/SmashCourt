-- Thanh toán chuyển khoản qua mã VietQR, SePay báo giao dịch về bằng webhook.
ALTER TYPE "payment_provider" ADD VALUE IF NOT EXISTS 'SEPAY';
