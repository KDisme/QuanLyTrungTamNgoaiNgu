const express = require('express');
const router = express.Router();
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const {
  resolveTenant,
  authenticate,
  requireRole,
  requireSelfOrRole,
  requireStudentAccess,
  requireClassAccess,
  requireScheduleAccess,
  requireFeeItemAccess,
  requireMockExamStudentAccess,
} = require('../middlewares/auth.middleware');
const authCtrl = require('../controllers/auth.controller');
const userCtrl = require('../controllers/user.controller');
const branchCtrl = require('../controllers/branch.controller');
const classCtrl = require('../controllers/class.controller');
const { scheduleController: schedCtrl, attendanceController: attendCtrl } = require('../controllers/schedule.controller');
const feeCtrl = require('../controllers/fee.controller');
const dashboardCtrl = require('../controllers/dashboard.controller');
const examCtrl = require('../controllers/exam.controller');
const aiGradingTrialCtrl = require('../controllers/aiGradingTrial.controller');
const aiGradingExperimentCtrl = require('../controllers/aiGradingExperiment.controller');
const homeworkCtrl = require('../controllers/homework.controller');
const homeworkBankCtrl = require('../controllers/homeworkQuestionBank.controller');
const homeworkAdaptiveCtrl = require('../controllers/homeworkAdaptive.controller');
const notificationCtrl = require('../controllers/notification.controller');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Thư mục chứa file đề thi (media của đề)
const uploadDir = path.join(__dirname, '../../uploads/exams');
fs.mkdirSync(uploadDir, { recursive: true });

// N2 FIX: Thư mục riêng cho bản ghi âm của học viên (phân quyền theo DB)
const recordingsDir = path.join(__dirname, '../../uploads/recordings');
fs.mkdirSync(recordingsDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname || '')}`),
  }),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ALLOWED_MIME = /^(image\/(jpeg|png|gif|webp)|audio\/(mpeg|wav|ogg|mp4|webm|aac)|application\/pdf)$/;
    const ALLOWED_EXT = /\.(jpg|jpeg|png|gif|webp|mp3|wav|ogg|m4a|webm|aac|pdf)$/i;
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (ALLOWED_MIME.test(file.mimetype) && ALLOWED_EXT.test(ext)) return cb(null, true);
    cb(Object.assign(new Error('Chỉ cho phép upload hình ảnh (jpg/png/gif/webp), audio (mp3/wav/ogg/m4a/webm/aac) hoặc PDF'), { status: 400 }));
  },
});

// N2 FIX: Multer riêng cho ghi âm speaking — chỉ audio, lưu vào uploads/recordings/
const uploadRecording = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, recordingsDir),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname || '')}`),
  }),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!/^audio\//.test(file.mimetype)) {
      return cb(Object.assign(new Error('Chỉ cho phép upload file audio cho phần Speaking'), { status: 400 }));
    }
    cb(null, true);
  },
});
const activityLogCtrl = require('../controllers/activityLog.controller');
const authenticateStream = require('../middlewares/authenticateStream');
const payosCtrl = require('../controllers/payos.controller');

// ─── H1 & R2 FIX: Rate limiters tách riêng từng endpoint, key theo IP (chuẩn hóa IPv6) + Email ───
const buildIpAccountKey = (extractAccount) => (req) => {
  const clientIp = req.ip ? ipKeyGenerator(req.ip) : 'ip';
  const account = String(extractAccount(req) || '').trim().toLowerCase();
  return `${clientIp}_${account}`;
};

const findTenantLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60, // 60 lần tra cứu tenant / 15 phút
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Quá nhiều yêu cầu tìm kiếm trung tâm. Vui lòng thử lại sau.' },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 phút
  max: 15,                   // tối đa 15 lần login sai/15 phút cho cùng 1 tài khoản
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: buildIpAccountKey((req) => req.body?.identifier || req.body?.email),
  message: { message: 'Quá nhiều lần đăng nhập không thành công. Vui lòng thử lại sau 15 phút.' },
});

const googleLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Quá nhiều yêu cầu đăng nhập Google. Vui lòng thử lại sau.' },
});

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 phút
  max: 5,                    // tối đa 5 lần gửi OTP/15 phút cho cùng 1 email
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: buildIpAccountKey((req) => req.body?.email),
  message: { message: 'Quá nhiều yêu cầu gửi OTP cho email này. Vui lòng thử lại sau 15 phút.' },
});

const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 phút
  max: 10,                   // tối đa 10 lần verify OTP/15 phút
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: buildIpAccountKey((req) => req.body?.email),
  message: { message: 'Quá nhiều lần xác thực OTP. Vui lòng thử lại sau 15 phút.' },
});
// ──────────────────────────────────────────────────────────────────────────────

// Upload Excel giữ trong RAM (không ghi ổ đĩa) — file thường nhỏ, chỉ dùng đọc 1 lần rồi bỏ.
const uploadExcel = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ALLOWED_EXT = /\.(xlsx|xls)$/i;
    if (ALLOWED_EXT.test(path.extname(file.originalname || ''))) return cb(null, true);
    cb(Object.assign(new Error('Chỉ cho phép upload file Excel (.xlsx, .xls)'), { status: 400 }));
  },
});

// ---- PORTAL (no tenant) ----
// H1 FIX: Áp dụng rate limit riêng biệt cho từng endpoint portal
router.post('/portal/find-tenant', findTenantLimiter, authCtrl.portalFindTenant);
router.post('/portal/send-otp', otpLimiter, authCtrl.sendOtp);
router.post('/portal/verify-otp', otpVerifyLimiter, authCtrl.verifyOtp);
router.get('/portal/preview-slug', authCtrl.previewSlug);

// ---- TENANT-SCOPED ROUTES ----
const tenantRouter = express.Router({ mergeParams: true });
router.use('/:tenantSlug', resolveTenant, tenantRouter);

// Auth – H1 FIX: rate limit login riêng biệt
tenantRouter.post('/auth/login', loginLimiter, authCtrl.login);
tenantRouter.post('/auth/google', googleLimiter, authCtrl.googleLogin);
tenantRouter.get('/auth/me', authenticate, authCtrl.me);


// Users
tenantRouter.get('/users', authenticate, requireRole('admin', 'staff'), userCtrl.getAll);
tenantRouter.get('/users/:id', authenticate, requireSelfOrRole('id', 'admin', 'staff'), userCtrl.getById);
tenantRouter.post('/users', authenticate, requireRole('admin', 'staff'), userCtrl.create);
tenantRouter.put('/users/:id', authenticate, requireSelfOrRole('id', 'admin', 'staff'), userCtrl.update);
tenantRouter.patch('/users/:id/toggle-status', authenticate, requireRole('admin'), userCtrl.toggleStatus);
tenantRouter.post('/users/:id/reset-password', authenticate, requireRole('admin'), userCtrl.resetPassword);
tenantRouter.post('/users/change-password', authenticate, userCtrl.changePassword);
tenantRouter.delete('/users/:id', authenticate, requireRole('admin'), userCtrl.delete);

// Branches
tenantRouter.get('/branches', authenticate, requireRole('admin', 'staff', 'teacher'), branchCtrl.getAll);
tenantRouter.get('/branches/:id', authenticate, requireRole('admin', 'staff', 'teacher'), branchCtrl.getById);
tenantRouter.post('/branches', authenticate, requireRole('admin'), branchCtrl.create);
tenantRouter.put('/branches/:id', authenticate, requireRole('admin'), branchCtrl.update);
tenantRouter.delete('/branches/:id', authenticate, requireRole('admin'), branchCtrl.delete);
tenantRouter.post('/branches/:id/rooms', authenticate, requireRole('admin'), branchCtrl.addRoom);
tenantRouter.put('/branches/:id/rooms/:roomId', authenticate, requireRole('admin'), branchCtrl.updateRoom);
tenantRouter.delete('/branches/:id/rooms/:roomId', authenticate, requireRole('admin'), branchCtrl.deleteRoom);

// Classes
tenantRouter.get('/classes', authenticate, classCtrl.getAll);
tenantRouter.get('/classes/next-code', authenticate, requireRole('admin', 'staff'), classCtrl.getNextCode);
tenantRouter.get('/classes/:id', authenticate, requireClassAccess('id'), classCtrl.getById);
tenantRouter.post('/classes', authenticate, requireRole('admin', 'staff'), classCtrl.create);
tenantRouter.put('/classes/:id', authenticate, requireRole('admin', 'staff'), classCtrl.update);
tenantRouter.delete('/classes/:id', authenticate, requireRole('admin'), classCtrl.delete);
tenantRouter.post('/classes/:id/students', authenticate, requireRole('admin', 'staff'), classCtrl.addStudent);
tenantRouter.delete('/classes/:id/students/:studentId', authenticate, requireRole('admin', 'staff'), classCtrl.removeStudent);
tenantRouter.get('/students/:studentId/classes', authenticate, requireStudentAccess('studentId'), classCtrl.getByStudent);

// Schedules
tenantRouter.get('/schedules', authenticate, schedCtrl.getList.bind(schedCtrl));
tenantRouter.get('/schedules/upcoming', authenticate, schedCtrl.getUpcoming.bind(schedCtrl));
tenantRouter.get('/classes/:classId/schedules', authenticate, requireClassAccess('classId'), schedCtrl.getByClass.bind(schedCtrl));
tenantRouter.post('/classes/:classId/schedules/preview', authenticate, requireRole('admin', 'staff'), schedCtrl.preview.bind(schedCtrl));
tenantRouter.post('/classes/:classId/schedules/generate', authenticate, requireRole('admin', 'staff'), schedCtrl.generate.bind(schedCtrl));
tenantRouter.get('/schedules/:id', authenticate, requireScheduleAccess('id'), schedCtrl.getById.bind(schedCtrl));
tenantRouter.put('/schedules/:id', authenticate, requireRole('admin', 'staff'), schedCtrl.update.bind(schedCtrl));
tenantRouter.patch('/schedules/:id/cancel', authenticate, requireRole('admin', 'staff'), schedCtrl.cancel.bind(schedCtrl));
tenantRouter.get('/schedules/:id/history', authenticate, requireScheduleAccess('id'), schedCtrl.history.bind(schedCtrl));

// Attendance
tenantRouter.get('/schedules/:scheduleId/attendance', authenticate, requireScheduleAccess('scheduleId'), attendCtrl.getBySchedule.bind(attendCtrl));
tenantRouter.post('/schedules/:scheduleId/attendance', authenticate, requireScheduleAccess('scheduleId', { write: true }), attendCtrl.save.bind(attendCtrl));
tenantRouter.get('/students/:studentId/attendance', authenticate, requireStudentAccess('studentId'), attendCtrl.getStudentAttendance.bind(attendCtrl));

// Fee Templates
tenantRouter.get('/fee-templates', authenticate, requireRole('admin', 'staff'), feeCtrl.getTemplates);
tenantRouter.post('/fee-templates', authenticate, requireRole('admin', 'staff'), feeCtrl.createTemplate);
tenantRouter.put('/fee-templates/:id', authenticate, requireRole('admin'), feeCtrl.updateTemplate);

// Fee Collections
tenantRouter.get('/fee-collections', authenticate, requireRole('admin', 'staff'), feeCtrl.getCollections);
tenantRouter.get('/fee-collections/:id', authenticate, requireRole('admin', 'staff'), feeCtrl.getCollectionById);
tenantRouter.post('/fee-collections', authenticate, requireRole('admin', 'staff'), feeCtrl.createCollection);
tenantRouter.patch('/fee-collections/:id/activate', authenticate, requireRole('admin', 'staff'), feeCtrl.activateCollection);
tenantRouter.patch('/fee-collections/:id/close', authenticate, requireRole('admin', 'staff'), feeCtrl.closeCollection);
tenantRouter.patch('/fee-collections/:id/cancel', authenticate, requireRole('admin'), feeCtrl.cancelCollection);

// Payments & Transactions
tenantRouter.post('/fee-items/:itemId/pay', authenticate, requireRole('admin', 'staff'), feeCtrl.recordPayment);
tenantRouter.get('/fee-items/:itemId/history', authenticate, requireFeeItemAccess('itemId'), feeCtrl.getTransactionHistory);
tenantRouter.patch('/fee-transactions/:id/cancel', authenticate, requireRole('admin'), feeCtrl.cancelTransaction);

// Student fees
tenantRouter.get('/students/:studentId/fee-collections', authenticate, requireStudentAccess('studentId'), feeCtrl.getStudentCollections);

// Expenses
tenantRouter.get('/expenses', authenticate, requireRole('admin', 'staff'), feeCtrl.getExpenses);
tenantRouter.post('/expenses', authenticate, requireRole('admin', 'staff'), feeCtrl.createExpense);
tenantRouter.put('/expenses/:id', authenticate, requireRole('admin', 'staff'), feeCtrl.updateExpense);
tenantRouter.delete('/expenses/:id', authenticate, requireRole('admin'), feeCtrl.deleteExpense);

// PayOS Online Payments
// Webhook: KHÔNG cần authenticate (PayOS server gọi trực tiếp, bảo mật bằng checksum)
tenantRouter.post('/payments/webhook', payosCtrl.handleWebhook);
// Student tạo link thanh toán
tenantRouter.post('/payments/create-link', authenticate, requireRole('student'), payosCtrl.createPaymentLink);
// Polling trạng thái đơn hàng (student hoặc admin)
tenantRouter.get('/payments/status/:orderCode', authenticate, payosCtrl.getOrderStatus);
// Học viên xem lịch sử đơn của mình
tenantRouter.get('/payments/my-orders', authenticate, requireRole('student'), payosCtrl.getMyOrders);


// Exams / Mock test module
const vstepZip = multer({ storage: multer.memoryStorage(), limits: { fileSize: 80 * 1024 * 1024, files: 1, fields: 0 } });
tenantRouter.post(['/exam-import/vstep','/exam-import/zip'], authenticate, requireRole('admin', 'staff'),
  vstepZip.single('file'), async (req, res, next) => {
    try {
      const result = await require('../services/vstepImport')(req.file?.buffer, req.tenant.id, req.user.id, req.query.commit === '1', uploadDir);
      res.json(result);
    } catch (e) {
      if (e.importError) return res.status(e.status).json({ message: e.message });
      next(e);
    }
  });
tenantRouter.get('/exam-formats', authenticate, examCtrl.getFormats);
tenantRouter.get('/exam-ai-config', authenticate, requireRole('admin', 'teacher'), examCtrl.getAiConfig);
tenantRouter.get('/exam-ai-quota', authenticate, requireRole('admin', 'teacher'), examCtrl.getAiQuota);
tenantRouter.post('/exam-media', authenticate, requireRole('admin', 'staff', 'teacher'), upload.single('file'), examCtrl.uploadMedia);
tenantRouter.get('/exam-question-groups', authenticate, requireRole('admin', 'staff', 'teacher'), examCtrl.listQuestionGroups);
tenantRouter.get('/exam-questions', authenticate, requireRole('admin', 'staff', 'teacher'), examCtrl.listQuestions);
tenantRouter.get('/exam-questions/:id', authenticate, requireRole('admin', 'staff', 'teacher'), examCtrl.getQuestion);
tenantRouter.post('/exam-questions', authenticate, requireRole('admin', 'staff', 'teacher'), examCtrl.createQuestion);
tenantRouter.put('/exam-questions/:id', authenticate, requireRole('admin', 'staff', 'teacher'), examCtrl.updateQuestion);
tenantRouter.delete('/exam-questions/:id', authenticate, requireRole('admin'), examCtrl.deleteQuestion);
tenantRouter.get('/exam-sets', authenticate, requireRole('admin', 'staff', 'teacher'), examCtrl.listExamSets);
tenantRouter.get('/exam-sets/:id', authenticate, requireRole('admin', 'staff', 'teacher'), examCtrl.getExamSet);
tenantRouter.post('/exam-sets', authenticate, requireRole('admin', 'staff'), examCtrl.createExamSet);
tenantRouter.put('/exam-sets/:id', authenticate, requireRole('admin', 'staff'), examCtrl.updateExamSet);
tenantRouter.post('/exam-sets/generate', authenticate, requireRole('admin', 'staff'), examCtrl.generateExamSet);
tenantRouter.delete('/exam-sets/:id', authenticate, requireRole('admin'), examCtrl.deleteExamSet);
tenantRouter.get('/mock-exams', authenticate, examCtrl.listMockExams);
tenantRouter.get('/mock-exams/:id', authenticate, examCtrl.getMockExam);
tenantRouter.post('/mock-exams', authenticate, requireRole('admin', 'staff'), examCtrl.createMockExam);
tenantRouter.put('/mock-exams/:id', authenticate, requireRole('admin', 'staff'), examCtrl.updateMockExam);
tenantRouter.delete('/mock-exams/:id', authenticate, requireRole('admin'), examCtrl.deleteMockExam);
tenantRouter.post('/mock-exam-students/:mockExamStudentId/start', authenticate, requireMockExamStudentAccess('mockExamStudentId', { write: true }), examCtrl.startAttempt);
tenantRouter.post('/mock-exam-students/:mockExamStudentId/reset-in-progress', authenticate, requireMockExamStudentAccess('mockExamStudentId', { write: true }), examCtrl.resetInProgressAttempt);
tenantRouter.post('/mock-exam-students/:mockExamStudentId/save-answer', authenticate, requireMockExamStudentAccess('mockExamStudentId', { write: true }), examCtrl.saveAnswer);
tenantRouter.post('/mock-exam-students/:mockExamStudentId/save-answers', authenticate, requireMockExamStudentAccess('mockExamStudentId', { write: true }), examCtrl.saveAnswersBatch);
tenantRouter.post('/mock-exam-students/:mockExamStudentId/recording', authenticate, requireMockExamStudentAccess('mockExamStudentId', { write: true }), uploadRecording.single('file'), examCtrl.uploadSubmissionRecording);

tenantRouter.post('/mock-exam-students/:mockExamStudentId/submit', authenticate, requireMockExamStudentAccess('mockExamStudentId', { write: true }), examCtrl.submitAnswers);
tenantRouter.patch('/mock-exam-students/:mockExamStudentId/grade', authenticate, requireRole('admin', 'teacher'), requireMockExamStudentAccess('mockExamStudentId'), examCtrl.gradeStudent); // #16: staff removed — only admin/teacher may grade
tenantRouter.post('/mock-exam-students/:mockExamStudentId/ai-grade', authenticate, requireRole('admin', 'teacher'), requireMockExamStudentAccess('mockExamStudentId'), examCtrl.runAiGrading);
tenantRouter.get('/mock-exam-students/:mockExamStudentId/grading-history', authenticate, requireRole('admin', 'teacher'), requireMockExamStudentAccess('mockExamStudentId'), examCtrl.getGradingHistory);
tenantRouter.post('/mock-exam-students/:mockExamStudentId/publish-grade', authenticate, requireRole('admin', 'teacher'), requireMockExamStudentAccess('mockExamStudentId'), examCtrl.publishGrade);

// Thử nghiệm chấm AI hàng loạt từ file Excel (đề + bài làm), phục vụ đánh giá độ chính xác AI
tenantRouter.post('/ai-grading-trials/import', authenticate, requireRole('admin', 'teacher'), uploadExcel.single('file'), aiGradingTrialCtrl.import);
tenantRouter.get('/ai-grading-trials', authenticate, requireRole('admin', 'teacher'), aiGradingTrialCtrl.list);
tenantRouter.get('/ai-grading-trials/:batchId', authenticate, requireRole('admin', 'teacher'), aiGradingTrialCtrl.getOne);
tenantRouter.post('/ai-grading-trials/:batchId/run', authenticate, requireRole('admin', 'teacher'), aiGradingTrialCtrl.run);
tenantRouter.get('/ai-grading-trials/:batchId/compare', authenticate, requireRole('admin', 'teacher'), aiGradingTrialCtrl.compare);
tenantRouter.patch('/ai-grading-trial-rows/:rowId/teacher-score', authenticate, requireRole('admin', 'teacher'), aiGradingTrialCtrl.setTeacherScore);
// So sánh phương án chấm (từng bài / gộp N bài / gộp ZIP) theo token, thời gian, điểm từng bài
tenantRouter.post('/ai-grading-trials/:batchId/experiments', authenticate, requireRole('admin', 'teacher'), aiGradingExperimentCtrl.start);
tenantRouter.get('/ai-grading-trials/:batchId/experiments', authenticate, requireRole('admin', 'teacher'), aiGradingExperimentCtrl.list);
tenantRouter.get('/ai-grading-trials/:batchId/experiments/report', authenticate, requireRole('admin', 'teacher'), aiGradingExperimentCtrl.report);
tenantRouter.get('/ai-grading-experiments/:experimentId', authenticate, requireRole('admin', 'teacher'), aiGradingExperimentCtrl.getOne);
tenantRouter.post('/ai-grading-experiments/:experimentId/stop', authenticate, requireRole('admin', 'teacher'), aiGradingExperimentCtrl.stop);
tenantRouter.delete('/ai-grading-experiments/:experimentId', authenticate, requireRole('admin', 'teacher'), aiGradingExperimentCtrl.remove);

// Dashboard
tenantRouter.get('/dashboard', authenticate, dashboardCtrl.getStats);

// Homework assignments
tenantRouter.get('/homework-assignments', authenticate, homeworkCtrl.list);
tenantRouter.get('/homework-assignments/:id', authenticate, homeworkCtrl.getById);
tenantRouter.post('/homework-assignments', authenticate, requireRole('admin', 'teacher'), homeworkCtrl.create);
tenantRouter.put('/homework-assignments/:id', authenticate, requireRole('admin', 'teacher'), homeworkCtrl.update);
tenantRouter.delete('/homework-assignments/:id', authenticate, requireRole('admin', 'teacher'), homeworkCtrl.delete);
tenantRouter.post('/homework-assignments/:id/submit', authenticate, homeworkCtrl.submit);
tenantRouter.patch('/homework-submissions/:submissionId/grade', authenticate, requireRole('admin', 'teacher'), homeworkCtrl.grade);

tenantRouter.get('/homework-question-bank', authenticate, requireRole('admin', 'teacher'), homeworkBankCtrl.list);
tenantRouter.post('/homework-question-bank', authenticate, requireRole('admin', 'teacher'), homeworkBankCtrl.create);
tenantRouter.post('/homework-question-bank/bulk', authenticate, requireRole('admin', 'teacher'), homeworkBankCtrl.bulkCreate);
tenantRouter.put('/homework-question-bank/:id', authenticate, requireRole('admin', 'teacher'), homeworkBankCtrl.update);
tenantRouter.delete('/homework-question-bank/:id', authenticate, requireRole('admin', 'teacher'), homeworkBankCtrl.delete);
tenantRouter.get('/homework-question-bank/:id/usage', authenticate, requireRole('admin', 'teacher'), homeworkBankCtrl.getUsage);
tenantRouter.post('/homework-assignments/:id/adaptive/start', authenticate, homeworkAdaptiveCtrl.start);
tenantRouter.post('/homework-adaptive-sessions/:sessionId/answer', authenticate, homeworkAdaptiveCtrl.answer);

tenantRouter.get('/notifications', authenticate, notificationCtrl.list);
tenantRouter.get('/notifications/unread-count', authenticate, notificationCtrl.unreadCount);
tenantRouter.patch('/notifications/:id/read', authenticate, notificationCtrl.markRead);
tenantRouter.patch('/notifications/read-all', authenticate, notificationCtrl.markAllRead);
tenantRouter.get('/notifications/stream', authenticateStream, notificationCtrl.streamEvents.bind(notificationCtrl));
tenantRouter.get('/homework-assignments/:id/preview', authenticate, homeworkCtrl.getPreview);

// Activity logs
tenantRouter.get('/activity-logs', authenticate, requireRole('admin'), activityLogCtrl.list);
tenantRouter.get('/activity-logs/actors', authenticate, requireRole('admin'), activityLogCtrl.getActors);

module.exports = router;
