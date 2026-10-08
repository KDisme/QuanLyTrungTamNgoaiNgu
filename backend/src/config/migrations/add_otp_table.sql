-- Migration: Tạo bảng lưu OTP xác thực đăng ký trung tâm mới
-- Chạy: psql -U postgres -d db1509 -f add_otp_table.sql

CREATE TABLE IF NOT EXISTS otp_verifications (
  id          SERIAL PRIMARY KEY,
  email       VARCHAR(255) NOT NULL,
  otp_code    VARCHAR(10)  NOT NULL,
  -- Lưu tạm toàn bộ payload đã validate + password đã hash
  payload     JSONB        NOT NULL,
  -- Số lần thử sai (tối đa 5)
  attempts    INTEGER      NOT NULL DEFAULT 0,
  expires_at  TIMESTAMPTZ  NOT NULL,
  verified_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_email ON otp_verifications(email);
