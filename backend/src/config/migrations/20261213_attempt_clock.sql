ALTER TABLE student_exam_attempts
  ADD COLUMN IF NOT EXISTS clock_skill text,
  ADD COLUMN IF NOT EXISTS clock_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS clock_end_at timestamptz;
