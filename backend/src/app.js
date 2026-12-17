const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const app = express();
const jwt = require('jsonwebtoken');

// R2 FIX: Tin tưởng reverse proxy (nginx) để req.ip là IP thật của client thay vì 127.0.0.1
app.set('trust proxy', 1);

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── R1 & C5 & N2 FIX: Phục vụ tệp /uploads an toàn ───────────────────────
// - /uploads/exams/ : xác thực JWT nếu token có mặt (audio/ảnh đề thi)
// - /uploads/recordings/: kiểm tra quyền theo DB (chỉ chủ sở hữu hoặc admin/staff/teacher cùng tenant)
app.get('/uploads/:type/:filename', async (req, res) => {
  const { type, filename } = req.params;
  const ALLOWED_TYPES = ['exams', 'recordings'];
  if (!ALLOWED_TYPES.includes(type)) {
    return res.status(403).json({ message: 'Loại file không hợp lệ' });
  }

  const safeFilename = path.basename(filename);
  const filePath = path.join(__dirname, '../uploads', type, safeFilename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ message: 'File không tồn tại' });
  }

  const token = (req.headers.authorization && req.headers.authorization.split(' ')[1]) || req.query.token;

  if (type === 'recordings') {
    // N2 FIX: Bản ghi âm — bắt buộc token hợp lệ + kiểm tra quyền theo DB
    if (!token) return res.status(401).json({ message: 'Yêu cầu đăng nhập để truy cập bản ghi âm' });
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ message: 'Token không hợp lệ hoặc đã hết hạn' });
    }

    // Kiểm tra quyền theo DB:
    // Admin/staff/teacher: được truy cập mọi recording của cùng tenant
    // Student: chỉ được truy cập recording của chính mình (mock_exam_student thuộc student_id)
    try {
      const pool = require('./config/database');
      const userRes = await pool.query(
        `SELECT u.id, u.tenant_id, u.is_active FROM users u
         WHERE u.id = $1 AND u.tenant_id = $2 AND u.is_active = TRUE`,
        [decoded.userId, decoded.tenantId]
      );
      if (!userRes.rows.length) return res.status(401).json({ message: 'Người dùng không hợp lệ' });

      const rolesRes = await pool.query(
        'SELECT role_type FROM roles WHERE user_id = $1 AND tenant_id = $2',
        [decoded.userId, decoded.tenantId]
      );
      const roles = rolesRes.rows.map((r) => r.role_type);
      const isPrivileged = roles.some((r) => ['admin', 'staff', 'teacher'].includes(r));

      // N2 FIX: Kiểm tra file thuộc tenant của người dùng cho mọi vai trò
      // Student: kiểm tra thêm file thuộc mock_exam_student của chính họ
      const checkParams = [`%${safeFilename}%`, decoded.tenantId];
      let sql = `SELECT 1 FROM student_exam_answers a
                 JOIN mock_exam_students ms ON ms.id = a.mock_exam_student_id
                 WHERE a.recording_url LIKE $1
                   AND ms.tenant_id = $2`;
      if (!isPrivileged) {
        sql += ` AND ms.student_id = $3`;
        checkParams.push(decoded.userId);
      }
      sql += ` LIMIT 1`;

      const ownerCheck = await pool.query(sql, checkParams);
      if (!ownerCheck.rows.length) {
        return res.status(403).json({ message: 'Bạn không có quyền truy cập bản ghi âm này' });
      }
    } catch (err) {
      console.error('[uploads/recordings] DB check error:', err.message);
      return res.status(500).json({ message: 'Lỗi kiểm tra quyền truy cập' });
    }


  } else if (type === 'exams') {
    // Đề thi (audio/ảnh): xác thực nếu token được truyền
    if (token) {
      try {
        jwt.verify(token, process.env.JWT_SECRET);
      } catch (err) {
        return res.status(401).json({ message: 'Token không hợp lệ' });
      }
    }
  }

  res.sendFile(filePath);
});


const routes = require('./routes');
app.use('/api', routes);

const pool = require('./config/database');

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected', timestamp: new Date() });
  } catch (err) {
    // M8: không lộ chi tiết lỗi DB ra ngoài
    res.status(503).json({ status: 'error', database: 'disconnected', timestamp: new Date() });
  }
});

app.use((req, res) => res.status(404).json({ message: 'Route not found' }));

// M8 FIX: Ẩn stack trace và message DB trong production
app.use((err, req, res, next) => {
  const status = err.status || 500;
  const isProd = process.env.NODE_ENV === 'production';
  // Lỗi 4xx do logic nghiệp vụ — an toàn để hiển thị message
  const safeMessage = status < 500 ? err.message : (isProd ? 'Internal Server Error' : err.message);
  if (status >= 500) console.error('HTTP request failed', status, err.code || 'INTERNAL_ERROR');
  res.status(status).json({
    message: safeMessage,
    ...(err.code && { code: err.code }),
    ...(!isProd && status >= 500 && { stack: err.stack }),
  });
});

module.exports = app;

