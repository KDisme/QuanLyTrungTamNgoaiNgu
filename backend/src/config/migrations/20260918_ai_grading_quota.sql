-- Giới hạn số lượt gọi Gemini chấm AI mỗi ngày theo tenant, để chủ động tránh bị 429 (quota)
-- thay vì để lỗi xảy ra rồi mới xử lý. 1 "lượt" = 1 lần gọi Gemini cho 1 câu Writing/Speaking.
CREATE TABLE IF NOT EXISTS ai_grading_daily_usage (
  tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  usage_date DATE NOT NULL,
  used_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, usage_date)
);