-- Migration: Thêm cột google_id vào bảng users
-- Chạy: psql -U postgres -d <tên_database> -f add_google_id.sql

ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255);
CREATE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id);
