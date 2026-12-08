-- So sánh các phương án chấm Writing hàng loạt: chấm riêng từng bài, gộp N bài / 1 request, gộp ZIP.
-- Mỗi lần chạy = 1 dòng trong ai_grading_experiments (ghi token, thời gian) + điểm từng bài trong *_results.
-- Không động vào bảng ai_grading_trial_rows nên kết quả "Chấm AI toàn bộ" cũ vẫn giữ nguyên.

CREATE TABLE IF NOT EXISTS ai_grading_experiments (
  id SERIAL PRIMARY KEY,
  tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  batch_id INTEGER NOT NULL REFERENCES ai_grading_trial_batches(id) ON DELETE CASCADE,
  method VARCHAR(20) NOT NULL,                 -- pack | zip
  pack_size INTEGER,                           -- pack: số bài / request (NULL với zip)
  options JSONB NOT NULL DEFAULT '{}'::jsonb,
  model VARCHAR(100),
  status VARCHAR(20) NOT NULL DEFAULT 'running', -- running | done | failed | stopped
  total_rows INTEGER NOT NULL DEFAULT 0,
  processed_rows INTEGER NOT NULL DEFAULT 0,
  graded_rows INTEGER NOT NULL DEFAULT 0,
  failed_rows INTEGER NOT NULL DEFAULT 0,
  api_calls INTEGER NOT NULL DEFAULT 0,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  thinking_tokens INTEGER NOT NULL DEFAULT 0,
  tool_tokens INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER,
  error_message TEXT,
  raw_usage JSONB NOT NULL DEFAULT '[]'::jsonb, -- usage gốc + thời gian từng lần gọi, để đối chiếu tên field
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  CONSTRAINT ai_grading_experiments_method_check CHECK (method IN ('pack','zip')),
  CONSTRAINT ai_grading_experiments_status_check CHECK (status IN ('running','done','failed','stopped'))
);

CREATE TABLE IF NOT EXISTS ai_grading_experiment_results (
  id SERIAL PRIMARY KEY,
  tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  experiment_id INTEGER NOT NULL REFERENCES ai_grading_experiments(id) ON DELETE CASCADE,
  row_id INTEGER NOT NULL REFERENCES ai_grading_trial_rows(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'graded', -- graded | failed
  ai_score NUMERIC(5,2),
  achievement_percent NUMERIC(5,2),
  criteria_scores JSONB NOT NULL DEFAULT '[]'::jsonb,
  feedback TEXT,
  improvement_notes TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ai_grading_experiment_results_status_check CHECK (status IN ('graded','failed')),
  CONSTRAINT ai_grading_experiment_results_unique UNIQUE (experiment_id, row_id)
);

CREATE INDEX IF NOT EXISTS idx_ai_experiments_batch ON ai_grading_experiments(tenant_id, batch_id, id);
CREATE INDEX IF NOT EXISTS idx_ai_experiment_results_exp ON ai_grading_experiment_results(tenant_id, experiment_id);