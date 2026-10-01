const XLSX = require('xlsx');
const pool = require('../config/database');
const { gradeWritingText, reserveQuota } = require('./aiGrading.service');

// Task 2 (bài luận/essay) VSTEP yêu cầu tối thiểu 250 từ, Task 1 (email/thư) tối thiểu 120 từ.
// Suy luận số từ tối thiểu từ tên cột trong Excel để nhắc AI đánh giá đúng.
function guessMinimumWords(taskLabel) {
  return /ess[ae]y|luận/i.test(String(taskLabel || '')) ? 250 : 120;
}

// Đọc file Excel theo đúng cấu trúc: dòng 1 = tên cột, dòng 2 = "Đề bài" (đề cho từng cột),
// các dòng sau = 1 học viên/dòng, cột đầu là họ tên, các cột còn lại là bài làm ứng với đề ở dòng 2.
function parseWorkbook(buffer) {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw Object.assign(new Error('File Excel không có sheet nào'), { status: 400 });
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null, blankrows: false });
  if (rows.length < 3) {
    throw Object.assign(new Error('File Excel cần tối thiểu 3 dòng: tiêu đề cột, đề bài, và ít nhất 1 học viên'), { status: 400 });
  }

  const header = rows[0];
  const promptRow = rows[1];
  const taskColumns = [];
  for (let col = 1; col < header.length; col += 1) {
    const label = header[col] != null ? String(header[col]).trim() : '';
    if (!label) continue;
    taskColumns.push({ col, label, prompt: promptRow[col] != null ? String(promptRow[col]).trim() : '' });
  }
  if (!taskColumns.length) {
    throw Object.assign(new Error('Không tìm thấy cột bài làm nào (cột B trở đi) trong Excel'), { status: 400 });
  }

  const items = [];
  for (let r = 2; r < rows.length; r += 1) {
    const row = rows[r];
    const studentName = row[0] != null ? String(row[0]).trim() : '';
    if (!studentName || /^đề bài$/i.test(studentName)) continue;
    for (const task of taskColumns) {
      const raw = row[task.col];
      const responseText = raw != null ? String(raw).trim() : '';
      if (!responseText) continue; // ô trống (ví dụ "Bài làm email thứ 2" không phải ai cũng làm) -> bỏ qua, không tạo dòng rác
      items.push({ studentName, taskLabel: task.label, prompt: task.prompt, responseText });
    }
  }
  if (!items.length) {
    throw Object.assign(new Error('Không đọc được bài làm nào từ file (tất cả các ô bài làm đều trống)'), { status: 400 });
  }
  return items;
}

async function importFromBuffer(tenantId, userId, buffer, filename) {
  const items = parseWorkbook(buffer);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const batch = await client.query(
      `INSERT INTO ai_grading_trial_batches (tenant_id, name, source_filename, status, total_rows, created_by)
       VALUES ($1,$2,$3,'pending',$4,$5) RETURNING *`,
      [tenantId, filename || 'Bộ đề thử nghiệm', filename || null, items.length, userId]
    );
    const batchId = batch.rows[0].id;
    for (const item of items) {
      await client.query(
        `INSERT INTO ai_grading_trial_rows (tenant_id, batch_id, student_name, task_label, prompt, response_text)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [tenantId, batchId, item.studentName, item.taskLabel, item.prompt, item.responseText]
      );
    }
    await client.query('COMMIT');
    return batch.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function listBatches(tenantId) {
  const result = await pool.query(
    `SELECT b.*, u.full_name AS created_by_name
     FROM ai_grading_trial_batches b LEFT JOIN users u ON u.id=b.created_by
     WHERE b.tenant_id=$1 ORDER BY b.id DESC`,
    [tenantId]
  );
  return result.rows;
}

async function getBatch(tenantId, batchId) {
  const batch = await pool.query(`SELECT * FROM ai_grading_trial_batches WHERE id=$1 AND tenant_id=$2`, [batchId, tenantId]);
  if (!batch.rows.length) return null;
  const rows = await pool.query(
    `SELECT * FROM ai_grading_trial_rows WHERE batch_id=$1 AND tenant_id=$2 ORDER BY id`,
    [batchId, tenantId]
  );
  return { ...batch.rows[0], rows: rows.rows };
}

// Chấm tuần tự từng dòng (giống aiGrading.service, tránh bắn quá nhiều request cùng lúc gây 429).
// Lỗi ở 1 dòng không làm dừng cả batch — lưu error_message và chạy tiếp dòng sau.
async function runBatch(tenantId, batchId) {
  await pool.query(`UPDATE ai_grading_trial_batches SET status='processing', updated_at=NOW() WHERE id=$1 AND tenant_id=$2`, [batchId, tenantId]);
  const pending = await pool.query(
    `SELECT * FROM ai_grading_trial_rows WHERE batch_id=$1 AND tenant_id=$2 AND status IN ('pending','failed') ORDER BY id`,
    [batchId, tenantId]
  );
  let gradedCount = 0;
  for (const row of pending.rows) {
    try {
      await reserveQuota(tenantId, 1);
      const result = await gradeWritingText({
        part: row.task_label,
        prompt: row.prompt,
        minimumWords: guessMinimumWords(row.task_label),
        responseText: row.response_text,
      });
      await pool.query(
        `UPDATE ai_grading_trial_rows SET status='graded', ai_score=$1, achievement_percent=$2,
           criteria_scores=$3::jsonb, feedback=$4, improvement_notes=$5, error_message=NULL, updated_at=NOW()
         WHERE id=$6 AND tenant_id=$7`,
        [result.score, result.achievementPercent, JSON.stringify(result.criteria), result.feedback, result.improvements, row.id, tenantId]
      );
      gradedCount += 1;
    } catch (err) {
      await pool.query(
        `UPDATE ai_grading_trial_rows SET status='failed', error_message=$1, updated_at=NOW() WHERE id=$2 AND tenant_id=$3`,
        [String(err.message || 'Lỗi không xác định').slice(0, 2000), row.id, tenantId]
      );
    }
    await pool.query(`UPDATE ai_grading_trial_batches SET graded_rows=graded_rows+1, updated_at=NOW() WHERE id=$1 AND tenant_id=$2`, [batchId, tenantId]);
  }
  const remaining = await pool.query(
    `SELECT COUNT(*)::int AS c FROM ai_grading_trial_rows WHERE batch_id=$1 AND tenant_id=$2 AND status='pending'`,
    [batchId, tenantId]
  );
  const failedCount = pending.rows.length - gradedCount;
  const finalStatus = remaining.rows[0].c > 0 ? 'pending' : (failedCount > 0 && gradedCount === 0 ? 'failed' : 'done');
  await pool.query(`UPDATE ai_grading_trial_batches SET status=$1, updated_at=NOW() WHERE id=$2 AND tenant_id=$3`, [finalStatus, batchId, tenantId]);
  return getBatch(tenantId, batchId);
}

async function setTeacherScore(tenantId, rowId, teacherScore) {
  const result = await pool.query(
    `UPDATE ai_grading_trial_rows SET teacher_score=$1, updated_at=NOW() WHERE id=$2 AND tenant_id=$3 RETURNING *`,
    [teacherScore === null || teacherScore === '' ? null : Number(teacherScore), rowId, tenantId]
  );
  return result.rows[0] || null;
}

// So khớp điểm AI với điểm giáo viên: lệch <= threshold điểm thì coi là "khớp".
// Mặc định threshold=0.5 (nửa band điểm) — đúng tinh thần "làm tròn 0.5" của thang VSTEP.
async function compareBatch(tenantId, batchId, threshold = 0.5) {
  const rows = await pool.query(
    `SELECT ai_score, teacher_score FROM ai_grading_trial_rows
     WHERE batch_id=$1 AND tenant_id=$2 AND status='graded' AND teacher_score IS NOT NULL`,
    [batchId, tenantId]
  );
  const compared = rows.rows.map((r) => {
    const signedDiff = Number(r.ai_score) - Number(r.teacher_score); // âm = AI chấm thấp hơn giáo viên
    return { aiScore: Number(r.ai_score), teacherScore: Number(r.teacher_score), diff: Math.abs(signedDiff), signedDiff, matched: Math.abs(signedDiff) <= threshold };
  });
  const matchedCount = compared.filter((c) => c.matched).length;
  const matchRate = compared.length ? Math.round((matchedCount / compared.length) * 1000) / 10 : null;
  const avgDiff = compared.length ? Math.round((compared.reduce((s, c) => s + c.diff, 0) / compared.length) * 100) / 100 : null;
  const avgSignedDiff = compared.length ? Math.round((compared.reduce((s, c) => s + c.signedDiff, 0) / compared.length) * 100) / 100 : null;
  const countAiLower = compared.filter((c) => c.signedDiff < -threshold).length;
  const countAiHigher = compared.filter((c) => c.signedDiff > threshold).length;
  return {
    threshold,
    totalCompared: compared.length,
    matchedCount,
    matchRate, // %
    avgDiff,
    avgSignedDiff, // âm = AI có xu hướng chấm thấp hơn giáo viên; dương = chấm cao hơn
    countAiLower,
    countAiHigher,
    meetsTarget: matchRate != null ? matchRate >= 80 : null,
  };
}

module.exports = { importFromBuffer, listBatches, getBatch, runBatch, setTeacherScore, compareBatch };