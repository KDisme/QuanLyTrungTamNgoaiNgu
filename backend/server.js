require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const keysDir = process.env.LOCAL_KEYS_DIR;
const readKey = key => require('fs').readFileSync(require('path').join(keysDir, key), 'utf8').trim();
if (keysDir) {
  process.env.DB_PASSWORD = readKey('db');
  process.env.JWT_SECRET = readKey('jwt');
}
const app = require('./src/app');
const migrateHomework = require('./src/config/migrate');
const aiGradingService = require('./src/services/aiGrading.service');
const examService = require('./src/services/exam.service');
const pool = require('./src/config/database');

const PORT = process.env.PORT || 3001;

// H7 FIX: Job nền — tự động nộp bài cho tất cả attempt đã hết giờ mỗi 2 phút
async function runAutoSubmitJob() {
  try {
    // Lấy tất cả tenantId đang active để chạy auto-submit
    const { rows } = await pool.query(
      `SELECT DISTINCT tenant_id FROM mock_exam_students
       WHERE status = 'in_progress'`
    );
    for (const { tenant_id } of rows) {
      await examService.autoSubmitExpiredAttempts(tenant_id).catch((err) =>
        console.error(`[AutoSubmit] tenant ${tenant_id}:`, err.message)
      );
    }
  } catch (err) {
    console.error('[AutoSubmit] Job error:', err.message);
  }
}

async function start() {
  try {
    await migrateHomework();
    if (keysDir) await require('./src/config/demo')(pool, readKey('demo'));
    console.log('✅ Database migration completed');
    const resumedAiJobs = await aiGradingService.resumeQueuedRuns();
    if (resumedAiJobs) console.log(`🤖 Resumed ${resumedAiJobs} queued AI grading job(s)`);
  } catch (err) {
    console.error('❌ Database migration failed:', err.message);
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📦 Environment: ${process.env.NODE_ENV}`);
  });

  // Chạy ngay lần đầu sau 30s rồi lặp lại mỗi 2 phút
  setTimeout(() => {
    runAutoSubmitJob();
    setInterval(() => aiGradingService.resumeQueuedRuns().catch(() =>
      console.error('AI queue recovery unavailable')), 60000).unref();
    setInterval(runAutoSubmitJob, 2 * 60 * 1000);
  }, 30 * 1000);
  console.log('⏱  AutoSubmit job scheduled (every 2 minutes)');
}

start();
