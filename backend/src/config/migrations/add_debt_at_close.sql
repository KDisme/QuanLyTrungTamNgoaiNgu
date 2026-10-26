-- Migration: M5 FIX - Thêm cột debt_at_close để snapshot số nợ tại thời điểm đóng đợt thu
-- Chạy lệnh: psql -U postgres -d db1509 -f add_debt_at_close.sql

ALTER TABLE fee_collection_items
  ADD COLUMN IF NOT EXISTS debt_at_close NUMERIC(12,2) DEFAULT NULL;

COMMENT ON COLUMN fee_collection_items.debt_at_close IS
  'Snapshot số tiền còn nợ tại thời điểm đóng đợt thu. Dùng cho báo cáo công nợ lịch sử.';
