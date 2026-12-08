-- Tính năng "Thử nghiệm chấm AI hàng loạt": import 1 file Excel gồm đề bài + bài làm học viên
-- (chưa gắn với học viên/kỳ thi thật trong hệ thống), cho AI chấm thử tất cả, rồi cho phép
-- nhập tay điểm giáo viên để so sánh % khớp sau này.

CREATE TABLE IF NOT EXISTS ai_grading_trial_batches (
  id SERIAL PRIMARY KEY,
  tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  source_filename VARCHAR(255),
  status VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending | processing | done | failed
  total_rows INTEGER NOT NULL DEFAULT 0,
  graded_rows INTEGER NOT NULL DEFAULT 0,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ai_grading_trial_batches_status_check CHECK (status IN ('pending','processing','done','failed'))
);

CREATE TABLE IF NOT EXISTS ai_grading_trial_rows (
  id SERIAL PRIMARY KEY,
  tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  batch_id INTEGER NOT NULL REFERENCES ai_grading_trial_batches(id) ON DELETE CASCADE,
  student_name VARCHAR(255) NOT NULL,
  task_label VARCHAR(255) NOT NULL,
  prompt TEXT,
  response_text TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending | graded | skipped_empty | failed
  ai_score NUMERIC(5,2),
  achievement_percent NUMERIC(5,2),
  criteria_scores JSONB NOT NULL DEFAULT '[]'::jsonb,
  feedback TEXT,
  improvement_notes TEXT,
  teacher_score NUMERIC(5,2),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ai_grading_trial_rows_status_check CHECK (status IN ('pending','graded','skipped_empty','failed'))
);

CREATE INDEX IF NOT EXISTS idx_ai_trial_rows_batch ON ai_grading_trial_rows(tenant_id, batch_id);
CREATE INDEX IF NOT EXISTS idx_ai_trial_batches_tenant ON ai_grading_trial_batches(tenant_id, created_at DESC);