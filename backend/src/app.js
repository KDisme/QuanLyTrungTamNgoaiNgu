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
  const isAudioFile = /\.(mp3|wav|ogg|m4a|aac|webm|flac)$/i.test(safeFilename);

  if (type === 'recordings' || (type === 'exams' && isAudioFile)) {
    // Bắt buộc token hợp lệ cho bản ghi âm và toàn bộ file âm thanh đề thi
    if (!token) return res.status(401).json({ message: 'Yêu cầu đăng nhập để truy cập tệp âm thanh' });
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ message: 'Token không hợp lệ hoặc đã hết hạn' });
    }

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

      if (type === 'recordings') {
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
      } else if (!isPrivileged) {
        // Học viên chỉ được truy cập file âm thanh của đề thi mà mình được giao
        const examAudioCheck = await pool.query(
          `SELECT 1
           FROM mock_exam_students ms
           JOIN mock_exams m ON m.id = ms.mock_exam_id AND m.tenant_id = ms.tenant_id
           JOIN exam_set_questions esq ON esq.exam_set_id = m.exam_set_id AND esq.tenant_id = m.tenant_id
           JOIN exam_questions q ON q.id = esq.question_id AND q.tenant_id = m.tenant_id
           LEFT JOIN exam_question_groups g ON g.tenant_id = q.tenant_id AND g.group_key = q.group_key
           WHERE ms.student_id = $1
             AND ms.tenant_id = $2
             AND (q.audio_url LIKE $3 OR g.media::text LIKE $3)
           LIMIT 1`,
          [decoded.userId, decoded.tenantId, `%${safeFilename}%`]
        );
        if (!examAudioCheck.rows.length) {
          return res.status(403).json({ message: 'Bạn không có quyền truy cập tệp âm thanh đề thi này' });
        }
      }
    } catch (err) {
      console.error(`[uploads/${type}] DB check error:`, err.message);
      return res.status(500).json({ message: 'Lỗi kiểm tra quyền truy cập' });
    }
  } else if (type === 'exams') {
    // Ảnh đề thi: xác thực nếu token được truyền
    if (token) {
      try {
        jwt.verify(token, process.env.JWT_SECRET);
      } catch (err) {
        return res.status(401).json({ message: 'Token không hợp lệ' });
      }
    }
  }

  if (isAudioFile) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.headers['x-protected-audio'] === '1') {
      const ext = path.extname(safeFilename).toLowerCase();
      const mimeMap = {
        '.mp3': 'audio/mpeg',
        '.wav': 'audio/wav',
        '.ogg': 'audio/ogg',
        '.m4a': 'audio/mp4',
        '.aac': 'audio/aac',
        '.webm': 'audio/webm',
        '.flac': 'audio/flac',
      };
      res.setHeader('X-Audio-Mime', mimeMap[ext] || 'audio/mpeg');
      res.setHeader('Content-Type', 'application/octet-stream');
      return fs.createReadStream(filePath).pipe(res);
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

