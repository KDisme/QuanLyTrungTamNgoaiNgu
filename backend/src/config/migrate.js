require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const pool = require('./database');
const fs = require('fs');
const path = require('path');

const statements = [
  `CREATE TABLE IF NOT EXISTS homework_assignments (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    instructions TEXT,
    due_date TIMESTAMPTZ NULL,
    allow_late_submission BOOLEAN NOT NULL DEFAULT FALSE,
    total_score NUMERIC(10,2) NOT NULL DEFAULT 100,
    status VARCHAR(30) NOT NULL DEFAULT 'draft',
    show_answers_after_submit BOOLEAN NOT NULL DEFAULT FALSE,
    show_score_after_submit BOOLEAN NOT NULL DEFAULT TRUE,
    require_password BOOLEAN NOT NULL DEFAULT FALSE,
    password_hash VARCHAR(255),
    time_limit_minutes INTEGER,
    shuffle_questions BOOLEAN NOT NULL DEFAULT FALSE,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `ALTER TABLE homework_assignments ADD COLUMN IF NOT EXISTS show_answers_after_submit BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE homework_assignments ADD COLUMN IF NOT EXISTS show_score_after_submit BOOLEAN NOT NULL DEFAULT TRUE`,
  `ALTER TABLE homework_assignments ADD COLUMN IF NOT EXISTS require_password BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE homework_assignments ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255)`,
  `ALTER TABLE homework_assignments ADD COLUMN IF NOT EXISTS time_limit_minutes INTEGER`,
  `ALTER TABLE homework_assignments ADD COLUMN IF NOT EXISTS shuffle_questions BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE homework_assignments ALTER COLUMN due_date TYPE TIMESTAMPTZ`,
  `CREATE INDEX IF NOT EXISTS idx_homework_assignments_tenant_status ON homework_assignments(tenant_id, status)`,
  `CREATE INDEX IF NOT EXISTS idx_homework_assignments_tenant_class ON homework_assignments(tenant_id, class_id)`,
  `CREATE TABLE IF NOT EXISTS homework_assignment_questions (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    assignment_id INTEGER NOT NULL REFERENCES homework_assignments(id) ON DELETE CASCADE,
    order_number INTEGER NOT NULL DEFAULT 1,
    question_type VARCHAR(40) NOT NULL,
    question_text TEXT NOT NULL,
    help_text TEXT,
    is_required BOOLEAN NOT NULL DEFAULT TRUE,
    score NUMERIC(10,2) NOT NULL DEFAULT 1,
    correct_answer TEXT,
    options JSONB NOT NULL DEFAULT '[]'::jsonb,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_homework_questions_assignment ON homework_assignment_questions(tenant_id, assignment_id, order_number)`,
  `CREATE TABLE IF NOT EXISTS homework_assignment_students (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    assignment_id INTEGER NOT NULL REFERENCES homework_assignments(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(30) NOT NULL DEFAULT 'assigned',
    assigned_at TIMESTAMP NOT NULL DEFAULT NOW(),
    started_at TIMESTAMP NULL,
    submitted_at TIMESTAMP NULL,
    total_score NUMERIC(10,2) NULL,
    feedback TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (assignment_id, student_id)
  )`,
  `ALTER TABLE homework_assignment_students ADD COLUMN IF NOT EXISTS started_at TIMESTAMP NULL`,
  `ALTER TABLE homework_assignment_students ADD COLUMN IF NOT EXISTS question_order JSONB`,
  `ALTER TABLE homework_assignment_students ADD COLUMN IF NOT EXISTS option_order JSONB NOT NULL DEFAULT '{}'::jsonb`,
  `CREATE INDEX IF NOT EXISTS idx_homework_assignment_students_assignment ON homework_assignment_students(tenant_id, assignment_id)`,
  `CREATE INDEX IF NOT EXISTS idx_homework_assignment_students_student ON homework_assignment_students(tenant_id, student_id)`,
  `CREATE TABLE IF NOT EXISTS homework_submissions (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    assignment_student_id INTEGER NOT NULL REFERENCES homework_assignment_students(id) ON DELETE CASCADE,
    answers JSONB NOT NULL DEFAULT '[]'::jsonb,
    status VARCHAR(30) NOT NULL DEFAULT 'submitted',
    total_score NUMERIC(10,2) NOT NULL DEFAULT 0,
    feedback TEXT,
    submitted_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    submitted_at TIMESTAMP NOT NULL DEFAULT NOW(),
    graded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    graded_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (assignment_student_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_homework_submissions_tenant_status ON homework_submissions(tenant_id, status)`,
  `CREATE TABLE IF NOT EXISTS homework_question_bank (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    question_type VARCHAR(30) NOT NULL DEFAULT 'multiple_choice_4',
    question_text TEXT NOT NULL,
    help_text TEXT,
    score NUMERIC(10,2) NOT NULL DEFAULT 1,
    correct_answer VARCHAR(20),
    options JSONB NOT NULL DEFAULT '[]',
    category VARCHAR(150),
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_homework_question_bank_tenant ON homework_question_bank(tenant_id)`,
  `CREATE INDEX IF NOT EXISTS idx_homework_question_bank_category ON homework_question_bank(tenant_id, category)`,
  `ALTER TABLE homework_question_bank ADD COLUMN IF NOT EXISTS irt_a NUMERIC(6,3) NOT NULL DEFAULT 1.0`,
  `ALTER TABLE homework_question_bank ADD COLUMN IF NOT EXISTS irt_b NUMERIC(6,3) NOT NULL DEFAULT 0.0`,
  `ALTER TABLE homework_question_bank ADD COLUMN IF NOT EXISTS irt_c NUMERIC(6,3) NOT NULL DEFAULT 0.25`,
  `ALTER TABLE homework_question_bank ADD COLUMN IF NOT EXISTS irt_calibrated_at TIMESTAMP NULL`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL DEFAULT 'system',
    title VARCHAR(255) NOT NULL,
    message TEXT,
    link VARCHAR(255),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_tenant_user ON notifications(tenant_id, user_id, is_read, created_at DESC)`,

  `CREATE TABLE IF NOT EXISTS activity_logs (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(255),
    actor_role VARCHAR(30),
    action_type VARCHAR(30) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id INTEGER,
    entity_name VARCHAR(255),
    description TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_activity_logs_tenant_created ON activity_logs(tenant_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_activity_logs_actor ON activity_logs(tenant_id, actor_id)`,
  `CREATE INDEX IF NOT EXISTS idx_activity_logs_entity ON activity_logs(tenant_id, entity_type, entity_id)`,
  `CREATE INDEX IF NOT EXISTS idx_activity_logs_action ON activity_logs(tenant_id, action_type)`,

  `CREATE TABLE IF NOT EXISTS homework_assignment_classes (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    assignment_id INTEGER NOT NULL REFERENCES homework_assignments(id) ON DELETE CASCADE,
    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (assignment_id, class_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_homework_assignment_classes_assignment ON homework_assignment_classes(tenant_id, assignment_id)`,
  `CREATE INDEX IF NOT EXISTS idx_homework_assignment_classes_class ON homework_assignment_classes(tenant_id, class_id)`,
  `ALTER TABLE homework_assignment_questions ADD COLUMN IF NOT EXISTS bank_question_id INTEGER REFERENCES homework_question_bank(id) ON DELETE SET NULL`,
  `CREATE INDEX IF NOT EXISTS idx_homework_assignment_questions_bank ON homework_assignment_questions(bank_question_id)`,

  // Backfill: các bài tập tạo trước khi có bảng homework_assignment_classes chỉ có class_id cũ,
  // chưa có dòng nào trong bảng liên kết mới -> khiến cột "Lớp" hiện "Chưa gán lớp".
  // ON CONFLICT DO NOTHING nhờ UNIQUE (assignment_id, class_id) nên chạy lại nhiều lần vẫn an toàn.
  `INSERT INTO homework_assignment_classes (tenant_id, assignment_id, class_id)
   SELECT tenant_id, id, class_id
   FROM homework_assignments
   WHERE class_id IS NOT NULL
   ON CONFLICT DO NOTHING`,

  `CREATE TABLE IF NOT EXISTS homework_adaptive_sessions (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    assignment_id INTEGER NOT NULL REFERENCES homework_assignments(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    current_theta NUMERIC(6,3) NOT NULL DEFAULT 0,
    used_question_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    history JSONB NOT NULL DEFAULT '[]'::jsonb,
    status VARCHAR(30) NOT NULL DEFAULT 'in_progress',
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (assignment_id, student_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_adaptive_sessions_tenant_status ON homework_adaptive_sessions(tenant_id, status)`,
  `ALTER TABLE homework_assignments ADD COLUMN IF NOT EXISTS is_adaptive BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE homework_assignments ADD COLUMN IF NOT EXISTS adaptive_question_count INTEGER NOT NULL DEFAULT 10`,
  // M7: Cột deleted_at phục vụ xóa mềm tài khoản người dùng
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL`,
  `CREATE INDEX IF NOT EXISTS idx_users_tenant_deleted ON users(tenant_id, deleted_at)`,
  // R3 FIX: Thêm underpaid và overpaid vào CHECK constraint của payment_orders
  `DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'payment_orders') THEN
      ALTER TABLE payment_orders DROP CONSTRAINT IF EXISTS chk_status;
      ALTER TABLE payment_orders ADD CONSTRAINT chk_status CHECK (status IN ('pending','paid','underpaid','overpaid','cancelled','expired'));
    END IF;
  END $$;`,
];

async function migrate() {
  const client = await pool.connect();
  try {
    // M1 FIX: Tạo bảng schema_migrations để lưu vết các file SQL đã chạy
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) NOT NULL UNIQUE,
        executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    for (const statement of statements) {
      await client.query(statement);
    }

    const migrationDirectory = path.join(__dirname, 'migrations');
    const migrationFiles = fs.readdirSync(migrationDirectory)
      .filter((filename) => filename.endsWith('.sql'))
      .sort();

    // Lấy danh sách migration đã chạy trước đó
    const executedRes = await client.query('SELECT filename FROM schema_migrations');
    const executedSet = new Set(executedRes.rows.map((r) => r.filename));

    for (const filename of migrationFiles) {
      if (executedSet.has(filename)) {
        // Đã chạy rồi thì bỏ qua để tránh reset dữ liệu (vd: grading_status của exam)
        continue;
      }

      await client.query('BEGIN');
      try {
        const sql = fs.readFileSync(path.join(migrationDirectory, filename), 'utf8');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [filename]);
        await client.query('COMMIT');
        console.log(`[Migration] Executed: ${filename}`);
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`[Migration] Error executing ${filename}:`, err);
        throw err;
      }
    }
    console.log('✅ Application schema migrated successfully');
  } finally {
    client.release();
  }
}

module.exports = migrate;

if (require.main === module) {
  migrate()
    .then(() => pool.end())
    .catch((err) => {
      console.error('❌ Homework migration failed:', err);
      pool.end().finally(() => process.exit(1));
    });
}
