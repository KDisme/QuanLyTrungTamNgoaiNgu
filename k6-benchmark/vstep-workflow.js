// vstep-workflow.js  —  Chạy bằng k6.
// Mỗi VU = 1 học viên làm trọn 1 phiên thi qua API:
//   Login -> Danh sách kỳ thi -> Tải đề + câu hỏi -> Bắt đầu làm bài
//   -> Tự lưu đáp án -> Nộp bài -> Kiểm tra kết quả đã lưu
// Cấu hình qua biến môi trường: VUS (mặc định 50), RAMP_SECONDS (0), THINK_SECONDS (0).

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const seed = JSON.parse(open('./seed.json'));
const VUS = Number(__ENV.VUS || 50);
const RAMP = Number(__ENV.RAMP_SECONDS || 0);   // các VU xuất phát rải đều trong ngần này giây (0 = cùng lúc)
const THINK = Number(__ENV.THINK_SECONDS || 0); // nghỉ giữa các bước (0 = không có think-time)
const LABEL = __ENV.RUN_LABEL || 'run1';
const BASE = `${seed.baseUrl}/${seed.tenant}`;
const STEPS = ['login', 'list_exams', 'load_exam', 'start_attempt', 'autosave', 'submit', 'verify_result'];

const sessionCompleted = new Rate('session_completed');

export const options = {
  scenarios: {
    vstep: { executor: 'per-vu-iterations', vus: VUS, iterations: 1, maxDuration: '10m' },
  },
  thresholds: {
    http_req_failed: [`rate<${__ENV.MAX_ERROR_RATE || 0.01}`],
    session_completed: [`rate>=${__ENV.MIN_COMPLETION_RATE || 0.99}`],
    ...Object.fromEntries(STEPS.map(s => [`http_req_duration{step:${s}}`, [`p(95)<${__ENV.P95_MS || 2000}`]])),
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

const WRITING_TEXT =
  'In my opinion, online learning offers many advantages for students who have busy schedules. ' +
  'First, learners can study at any time and review lessons as often as they need. ' +
  'Second, digital platforms provide immediate feedback, which helps students correct their mistakes quickly. ' +
  'However, online study also requires strong self-discipline and a stable internet connection. ' +
  'Therefore, I believe the best approach is to combine online practice with regular guidance from a teacher.';

function call(method, path, step, name, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const params = { headers, tags: { step, name } };
  const url = `${BASE}${path}`;
  return method === 'GET' ? http.get(url, params) : http.post(url, JSON.stringify(body || {}), params);
}

function json(res) {
  try { return res.json(); } catch (_) { return null; }
}

function buildAnswers(questions) {
  const answers = [];
  for (const q of questions || []) {
    const opts = q.options || [];
    if (opts.length) {
      // Trắc nghiệm (Listening/Reading): chọn đáp án xác định theo (id câu + VU) để chạy lại giống nhau
      answers.push({ questionId: q.id, selectedOptionId: opts[(Number(q.id) + __VU) % opts.length].id });
    } else if (String(q.skill) === 'Writing') {
      answers.push({
        questionId: q.id,
        answerText: WRITING_TEXT,
        wordCount: WRITING_TEXT.split(/\s+/).length,
        charCount: WRITING_TEXT.length,
      });
    }
    // Speaking: cần upload file ghi âm -> không nằm trong benchmark này
  }
  return answers;
}

export default function () {
  if (RAMP > 0) sleep(((__VU - 1) / Math.max(VUS - 1, 1)) * RAMP);

  const student = seed.students[(__VU - 1) % seed.students.length];
  const fail = (why, r) => {
    console.error(`VU ${__VU} (${student.email}): ${why}` + (r ? ` | status=${r.status} body=${String(r.body).slice(0, 200)}` : ''));
    sessionCompleted.add(false);
  };

  // 1) Login
  let res = call('POST', '/auth/login', 'login', 'POST /auth/login', { identifier: student.email, password: seed.password });
  const token = json(res)?.token;
  if (!check(res, { 'login 200': (r) => r.status === 200 }) || !token) return fail('login lỗi', res);
  sleep(THINK);

  // 2) Danh sách kỳ thi (để lấy mock_exam_student_id của chính học viên)
  res = call('GET', `/mock-exams?search=${encodeURIComponent(seed.title)}&limit=20`, 'list_exams', 'GET /mock-exams', null, token);
  const mine = (json(res)?.mockExams || []).find((m) => m.id === seed.mockExamId);
  const mesId = mine?.mock_exam_student_id;
  if (!check(res, { 'list 200': (r) => r.status === 200 }) || !mesId) return fail('không thấy kỳ thi trong danh sách', res);
  sleep(THINK);

  // 3) Tải đề + toàn bộ câu hỏi
  res = call('GET', `/mock-exams/${seed.mockExamId}`, 'load_exam', 'GET /mock-exams/:id', null, token);
  const exam = json(res);
  const questions = exam?.questions || [];
  if (!check(res, { 'load exam 200': (r) => r.status === 200, 'có câu hỏi': () => questions.length > 0 })) return fail('tải đề lỗi', res);
  sleep(THINK);

  // 4) Bắt đầu làm bài
  res = call('POST', `/mock-exam-students/${mesId}/start`, 'start_attempt', 'POST /mock-exam-students/:id/start', null, token);
  if (!check(res, { 'start 200': (r) => r.status === 200, 'còn thời gian': (r) => (json(r)?.remaining_seconds || 0) > 0 })) return fail('bắt đầu làm bài lỗi', res);
  sleep(THINK);

  // 5) Tự lưu đáp án (giống autosave của giao diện: lưu một phần, rồi lưu toàn bộ)
  const answers = buildAnswers(questions);
  const half = answers.slice(0, Math.ceil(answers.length / 2));
  for (const batch of [half, answers]) {
    res = call('POST', `/mock-exam-students/${mesId}/save-answers`, 'autosave', 'POST /mock-exam-students/:id/save-answers', { answers: batch }, token);
    if (!check(res, { 'autosave 200': (r) => r.status === 200 })) return fail('lưu đáp án lỗi', res);
    sleep(THINK);
  }

  // 6) Nộp bài (gửi toàn bộ đáp án như giao diện)
  res = call('POST', `/mock-exam-students/${mesId}/submit`, 'submit', 'POST /mock-exam-students/:id/submit', { answers }, token);
  if (!check(res, { 'submit 200': (r) => r.status === 200, 'đã nộp': (r) => ['submitted', 'graded'].includes(json(r)?.status) })) return fail('nộp bài lỗi', res);
  sleep(THINK);

  // 7) Kiểm tra kết quả đã được lưu
  res = call('GET', `/mock-exams/${seed.mockExamId}`, 'verify_result', 'GET /mock-exams/:id (result)', null, token);
  const stored = json(res)?.students?.[0];
  const ok = check(res, {
    'verify 200': (r) => r.status === 200,
    'kết quả đã lưu': () => ['submitted', 'graded'].includes(stored?.status),
  });
  sessionCompleted.add(ok);
}

// ---- In bảng số liệu để điền vào bài báo + lưu JSON đầy đủ ----
const vals = (m) => (m ? (m.values || m) : {});
const sec = (ms) => (ms === undefined ? 'n/a' : (ms / 1000).toFixed(3) + ' s');

export function handleSummary(data) {
  const d = vals(data.metrics.http_req_duration);
  const reqs = vals(data.metrics.http_reqs);
  const failed = vals(data.metrics.http_req_failed);
  const done = vals(data.metrics.session_completed);
  const iters = vals(data.metrics.iterations);
  const durMs = data.state && data.state.testRunDurationMs;

  const lines = [];
  lines.push('');
  lines.push(`===== KẾT QUẢ ${LABEL} (điền vào bảng bài báo) =====`);
  lines.push(`VU: ${VUS} | ramp-up: ${RAMP > 0 ? RAMP + ' s' : 'none'} | think-time: ${THINK > 0 ? THINK + ' s' : 'none'} | iterations/VU: 1`);
  const completed = done.passes !== undefined ? done.passes : Math.round((done.rate || 0) * iters.count);
  lines.push(`Phiên hoàn tất        : ${completed} / ${iters.count}  (session_completed = ${((done.rate || 0) * 100).toFixed(1)}%)`);
  lines.push(`HTTP error rate       : ${((failed.rate || 0) * 100).toFixed(2)}%`);
  lines.push(`Mean                  : ${sec(d.avg)}`);
  lines.push(`Median / P90 / P95    : ${sec(d.med)} / ${sec(d['p(90)'])} / ${sec(d['p(95)'])}`);
  lines.push(`Max                   : ${sec(d.max)}`);
  lines.push(`Throughput            : ${(reqs.rate || 0).toFixed(2)} requests/s`);
  lines.push(`Total HTTP requests   : ${reqs.count}`);
  lines.push(`Test duration         : ${durMs === undefined ? 'n/a' : (durMs / 1000).toFixed(1) + ' s'}`);
  lines.push('');
  lines.push('--- Theo từng bước (avg / med / p95 / max) ---');
  for (const s of STEPS) {
    const m = vals(data.metrics[`http_req_duration{step:${s}}`]);
    lines.push(`${s.padEnd(14)}: ${sec(m.avg)} / ${sec(m.med)} / ${sec(m['p(95)'])} / ${sec(m.max)}`);
  }
  lines.push('');

  const text = lines.join('\n');
  return {
    stdout: text,
    [`result-${LABEL}.txt`]: text,
    [`summary-${LABEL}.json`]: JSON.stringify(data, null, 2),
  };
}