const pool = require('../config/database');
const { estimateThetaEAP } = require('./irt/ability');
const { selectNextItem } = require('./irt/itemSelector');
const { normalizeAnswerValue } = require('./homework/utils');

function mapSession(row) {
  return {
    id: row.id,
    assignmentId: row.assignment_id,
    studentId: row.student_id,
    currentTheta: Number(row.current_theta),
    usedQuestionIds: row.used_question_ids,
    status: row.status,
  };
}

class HomeworkAdaptiveService {
  async _getTargetCount(tenantId, assignmentId) {
    const { rows } = await pool.query(
      `SELECT adaptive_question_count FROM homework_assignments WHERE id=$1 AND tenant_id=$2`,
      [assignmentId, tenantId]
    );
    return rows[0] ? Number(rows[0].adaptive_question_count) : 10;
  }

  async _pickNext(tenantId, session) {
    const usedIds = Array.isArray(session.used_question_ids) ? session.used_question_ids : [];

    const targetCount = await this._getTargetCount(tenantId, session.assignment_id);
    if (usedIds.length >= targetCount) {
      return null;
    }

    const params = [tenantId];
    let where = `tenant_id = $1 AND question_type != 'essay'`;
    if (usedIds.length) {
      where += ` AND id NOT IN (${usedIds.map((_, i) => `$${i + 2}`).join(',')})`;
      params.push(...usedIds);
    }
    const { rows } = await pool.query(
      `SELECT id, question_text, question_type, options, irt_a, irt_b, irt_c
       FROM homework_question_bank WHERE ${where}`,
      params
    );
    if (!rows.length) return null;

    const candidates = rows.map((r) => ({
      id: r.id,
      questionText: r.question_text,
      questionType: r.question_type,
      options: r.options,
      a: Number(r.irt_a),
      b: Number(r.irt_b),
      c: Number(r.irt_c),
    }));
    return selectNextItem(Number(session.current_theta) || 0, candidates);
  }

  async start(tenantId, user, assignmentId) {
    // 1. C4/H3 FIX: Kiểm tra assignment tồn tại, thuộc tenant, active và là adaptive
    const aRes = await pool.query(
      `SELECT * FROM homework_assignments WHERE id=$1 AND tenant_id=$2`,
      [assignmentId, tenantId]
    );
    if (!aRes.rows.length) throw Object.assign(new Error('Không tìm thấy bài tập'), { status: 404 });
    const assignment = aRes.rows[0];
    if (assignment.status !== 'active') throw Object.assign(new Error('Bài tập chưa mở hoặc đã đóng'), { status: 400 });
    if (!assignment.is_adaptive) throw Object.assign(new Error('Bài tập này không phải dạng trắc nghiệm thích ứng'), { status: 400 });

    // 2. C4/H3 FIX: Kiểm tra học viên được giao bài
    const sRes = await pool.query(
      `SELECT id, status FROM homework_assignment_students WHERE assignment_id=$1 AND student_id=$2 AND tenant_id=$3`,
      [assignmentId, user.id, tenantId]
    );
    if (!sRes.rows.length) throw Object.assign(new Error('Bạn chưa được giao bài tập này'), { status: 403 });

    const existing = await pool.query(
      `SELECT * FROM homework_adaptive_sessions WHERE tenant_id=$1 AND assignment_id=$2 AND student_id=$3`,
      [tenantId, assignmentId, user.id]
    );
    let session = existing.rows[0];
    if (!session) {
      const inserted = await pool.query(
        `INSERT INTO homework_adaptive_sessions (tenant_id, assignment_id, student_id)
         VALUES ($1,$2,$3) RETURNING *`,
        [tenantId, assignmentId, user.id]
      );
      session = inserted.rows[0];
    }

    const targetCount = await this._getTargetCount(tenantId, assignmentId);
    const history = Array.isArray(session.history) ? session.history : [];
    const usedIds = Array.isArray(session.used_question_ids) ? session.used_question_ids : [];

    // Kiểm tra câu hỏi đang chờ trả lời dở (nếu học viên refresh trang)
    const pendingItem = history.find((h) => h.pending);
    let nextQuestion = null;
    if (pendingItem) {
      const qRes = await pool.query(
        `SELECT id, question_text, question_type, options FROM homework_question_bank WHERE id=$1 AND tenant_id=$2`,
        [pendingItem.questionId, tenantId]
      );
      if (qRes.rows.length) {
        const r = qRes.rows[0];
        nextQuestion = {
          id: r.id,
          questionText: r.question_text,
          questionType: r.question_type,
          options: r.options,
        };
      }
    }

    if (!nextQuestion && session.status !== 'completed') {
      const rawNext = await this._pickNext(tenantId, session);
      if (rawNext) {
        history.push({ questionId: rawNext.id, pending: true });
        await pool.query(
          `UPDATE homework_adaptive_sessions SET history=$1, updated_at=NOW() WHERE id=$2`,
          [JSON.stringify(history), session.id]
        );
        nextQuestion = {
          id: rawNext.id,
          questionText: rawNext.questionText,
          questionType: rawNext.questionType,
          options: rawNext.options,
        };
      } else {
        await this._finalizeSession(tenantId, session, sRes.rows[0].id, user.id);
      }
    }

    return { session: mapSession(session), nextQuestion, answeredCount: usedIds.length, targetCount };
  }

  async answer(tenantId, user, sessionId, { questionId, studentAnswer }) {
    const found = await pool.query(
      `SELECT * FROM homework_adaptive_sessions WHERE id=$1 AND tenant_id=$2 AND student_id=$3`,
      [sessionId, tenantId, user.id]
    );
    const session = found.rows[0];
    if (!session) throw Object.assign(new Error('Không tìm thấy phiên làm bài'), { status: 404 });
    if (session.status === 'completed') throw Object.assign(new Error('Phiên làm bài đã kết thúc'), { status: 400 });

    const history = Array.isArray(session.history) ? session.history : [];
    const pendingIndex = history.findIndex((h) => h.pending);
    const pendingItem = pendingIndex >= 0 ? history[pendingIndex] : null;

    // H3 FIX: Kiểm tra questionId phải đúng câu hỏi đang chờ trả lời
    if (!pendingItem || Number(pendingItem.questionId) !== Number(questionId)) {
      throw Object.assign(new Error('Câu hỏi không hợp lệ hoặc đã được trả lời trước đó'), { status: 400 });
    }

    const q = await pool.query(
      `SELECT id, irt_a, irt_b, irt_c, correct_answer, question_type FROM homework_question_bank WHERE id=$1 AND tenant_id=$2`,
      [questionId, tenantId]
    );
    const item = q.rows[0];
    if (!item) throw Object.assign(new Error('Không tìm thấy câu hỏi'), { status: 404 });

    const correct = normalizeAnswerValue(studentAnswer) === normalizeAnswerValue(item.correct_answer);

    // Cập nhật câu hỏi từ pending sang answered
    history[pendingIndex] = {
      questionId: item.id,
      a: Number(item.irt_a),
      b: Number(item.irt_b),
      c: Number(item.irt_c),
      correct: !!correct,
      studentAnswer,
    };

    const answeredHistory = history.filter((h) => !h.pending);
    const newTheta = estimateThetaEAP(answeredHistory);

    const usedIds = Array.isArray(session.used_question_ids) ? session.used_question_ids : [];
    if (!usedIds.includes(item.id)) usedIds.push(item.id);

    const targetCount = await this._getTargetCount(tenantId, session.assignment_id);
    let nextQuestion = null;

    if (usedIds.length < targetCount) {
      const updatedForPick = { ...session, current_theta: newTheta, used_question_ids: usedIds };
      const rawNext = await this._pickNext(tenantId, updatedForPick);
      if (rawNext) {
        history.push({ questionId: rawNext.id, pending: true });
        nextQuestion = {
          id: rawNext.id,
          questionText: rawNext.questionText,
          questionType: rawNext.questionType,
          options: rawNext.options,
        };
      }
    }

    const isDone = !nextQuestion || usedIds.length >= targetCount;
    const sessionStatus = isDone ? 'completed' : 'in_progress';

    const updated = await pool.query(
      `UPDATE homework_adaptive_sessions
       SET current_theta=$1, used_question_ids=$2, history=$3, status=$4, updated_at=NOW()
       WHERE id=$5 RETURNING *`,
      [newTheta, JSON.stringify(usedIds), JSON.stringify(history), sessionStatus, sessionId]
    );
    const updatedSession = updated.rows[0];

    // H3 FIX: Khi hoàn thành, ghi nhận kết quả vào homework_submissions
    if (isDone) {
      const studentAssign = await pool.query(
        `SELECT id FROM homework_assignment_students WHERE assignment_id=$1 AND student_id=$2 AND tenant_id=$3`,
        [session.assignment_id, user.id, tenantId]
      );
      if (studentAssign.rows.length) {
        await this._finalizeSession(tenantId, updatedSession, studentAssign.rows[0].id, user.id);
      }
    }

    return { session: mapSession(updatedSession), nextQuestion, wasCorrect: correct, answeredCount: usedIds.length, targetCount };
  }

  async _finalizeSession(tenantId, session, assignmentStudentId, userId) {
    const history = Array.isArray(session.history) ? session.history.filter((h) => !h.pending) : [];
    const correctCount = history.filter((h) => h.correct).length;
    const totalQuestions = history.length;
    const totalScore = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) / 10 : 0;

    const storedAnswers = history.map((h) => ({
      questionId: h.questionId,
      isCorrect: h.correct,
      selectedAnswer: h.studentAnswer || null,
      score: h.correct ? 1 : 0,
    }));

    await pool.query(
      `INSERT INTO homework_submissions
       (tenant_id, assignment_student_id, answers, status, total_score, submitted_by, submitted_at, graded_at)
       VALUES ($1,$2,$3::jsonb,'graded',$4,$5,NOW(),NOW())
       ON CONFLICT (assignment_student_id)
       DO UPDATE SET answers=EXCLUDED.answers,
         status='graded',
         total_score=EXCLUDED.total_score,
         graded_at=NOW(),
         updated_at=NOW()`,
      [tenantId, assignmentStudentId, JSON.stringify(storedAnswers), totalScore, userId]
    );

    await pool.query(
      `UPDATE homework_assignment_students SET status='graded', updated_at=NOW() WHERE id=$1 AND tenant_id=$2`,
      [assignmentStudentId, tenantId]
    );
  }
}

module.exports = new HomeworkAdaptiveService();