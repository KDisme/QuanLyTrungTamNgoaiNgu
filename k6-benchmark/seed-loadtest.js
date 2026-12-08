// seed-loadtest.js  —  Chạy bằng Node (>= 18), KHÔNG chạy bằng k6.
// Việc làm: tạo N tài khoản học viên loadtest, tạo 1 kỳ thi mới (status=active)
// gán cho N học viên đó, rồi ghi seed.json cho script k6 đọc.
// Mỗi lần chạy lại benchmark phải chạy lại file này (attempt_limit = 1 nên mỗi kỳ thi chỉ làm được 1 lần).
//
// Cách dùng (PowerShell):
//   $env:ADMIN_ID="admin@demo.vn"; $env:ADMIN_PASS="matkhau"; node seed-loadtest.js

const BASE_URL = process.env.BASE_URL || 'http://localhost:3001/api';
const TENANT = process.env.TENANT || 'demo';
const ADMIN_ID = process.env.ADMIN_ID;
const ADMIN_PASS = process.env.ADMIN_PASS;
const N = Number(process.env.STUDENTS || 50);
const STUDENT_PASSWORD = process.env.STUDENT_PASSWORD || 'Load@12345';
const EXAM_SET_ID = process.env.EXAM_SET_ID ? Number(process.env.EXAM_SET_ID) : null;

if (!ADMIN_ID || !ADMIN_PASS) {
  console.error('Thiếu ADMIN_ID / ADMIN_PASS (tài khoản admin của tenant).');
  process.exit(1);
}

const api = `${BASE_URL}/${TENANT}`;

async function call(method, path, body, token) {
  const res = await fetch(`${api}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch (_) { /* không phải JSON */ }
  return { status: res.status, data };
}

async function login(identifier, password) {
  const r = await call('POST', '/auth/login', { identifier, password });
  return r.status === 200 ? r.data : null;
}

(async () => {
  // 1. Đăng nhập admin
  const admin = await login(ADMIN_ID, ADMIN_PASS);
  if (!admin) throw new Error('Đăng nhập admin thất bại — kiểm tra TENANT / ADMIN_ID / ADMIN_PASS / backend đã chạy chưa.');
  const adminToken = admin.token;

  // 2. Chọn đề thi
  const sets = await call('GET', '/exam-sets?limit=100', null, adminToken);
  const examSets = sets.data?.examSets || [];
  console.log('Các đề hiện có:');
  examSets.forEach((e) =>
    console.log(`  id=${e.id}  format=${e.format_code}  câu hỏi=${e.question_count}  "${e.title}"`));

  let examSet = EXAM_SET_ID ? examSets.find((e) => e.id === EXAM_SET_ID) : null;
  if (!examSet) {
    examSet = examSets
      .filter((e) => String(e.format_code || '').includes('VSTEP'))
      .sort((a, b) => Number(b.question_count) - Number(a.question_count))[0];
  }
  if (!examSet) throw new Error('Không tìm thấy đề VSTEP. Đặt EXAM_SET_ID=<id đề> rồi chạy lại.');
  console.log(`\n=> Dùng đề id=${examSet.id} (${examSet.format_code}, ${examSet.question_count} câu). Bài báo ghi 80 câu — hãy kiểm tra khớp.`);

  // 3. Tạo / lấy tài khoản học viên
  const students = [];
  for (let i = 1; i <= N; i++) {
    const email = `loadtest${String(i).padStart(3, '0')}@loadtest.local`;
    let session = await login(email, STUDENT_PASSWORD);
    if (!session) {
      const created = await call('POST', '/users', {
        fullName: `Load Test ${String(i).padStart(3, '0')}`,
        email,
        password: STUDENT_PASSWORD,
        roles: ['student'],
        studentInfo: {},
      }, adminToken);
      if (created.status !== 201 && created.status !== 200) {
        throw new Error(`Tạo user ${email} lỗi: ${created.status} ${JSON.stringify(created.data)}`);
      }
      session = await login(email, STUDENT_PASSWORD);
      if (!session) throw new Error(`Không đăng nhập được ${email} sau khi tạo.`);
    }
    students.push({ id: session.user.id, email });
  }
  console.log(`Đã có ${students.length} tài khoản học viên loadtest.`);

  // 4. Tạo kỳ thi mới, gán cho các học viên
  const title = `LOADTEST-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  const exam = await call('POST', '/mock-exams', {
    examSetId: examSet.id,
    title,
    status: 'active',
    attemptLimit: 1,
    showResult: true,
    studentIds: students.map((s) => s.id),
  }, adminToken);
  if (exam.status !== 201) throw new Error(`Tạo kỳ thi lỗi: ${exam.status} ${JSON.stringify(exam.data)}`);

  const seed = {
    baseUrl: BASE_URL,
    tenant: TENANT,
    password: STUDENT_PASSWORD,
    mockExamId: exam.data.id,
    title,
    examSetId: examSet.id,
    questionCount: Number(examSet.question_count),
    students,
  };
  require('fs').writeFileSync('seed.json', JSON.stringify(seed, null, 2));
  console.log(`\nXong. Kỳ thi id=${seed.mockExamId}, ${students.length} học viên. Đã ghi seed.json`);
})().catch((e) => { console.error('LỖI:', e.message); process.exit(1); });
