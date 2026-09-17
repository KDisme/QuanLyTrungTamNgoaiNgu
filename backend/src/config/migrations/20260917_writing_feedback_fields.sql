-- Thêm 2 trường mới vào kết quả chấm AI cho Writing/Speaking:
--   improvement_notes    : gợi ý cụ thể cần cải thiện (tiếng Việt, do AI sinh ra)
--   achievement_percent  : % đạt được so với band điểm tối đa (tính từ điểm rubric đã có, 0-100)
ALTER TABLE exam_answer_gradings
  ADD COLUMN IF NOT EXISTS improvement_notes TEXT,
  ADD COLUMN IF NOT EXISTS achievement_percent NUMERIC(5,2);