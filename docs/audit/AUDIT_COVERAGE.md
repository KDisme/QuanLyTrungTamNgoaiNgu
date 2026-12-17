> Mốc trước sửa. Những thông tin về lỗi và điều kiện chạy phía dưới là lịch sử. Đọc [FINAL_REPORT.md](FINAL_REPORT.md) và [PROGRESS.md](PROGRESS.md) để biết trạng thái sau kiểm thử.

# Phạm vi đánh giá 12/12/2026

Đã kiểm kê ZIP, quét cấu trúc toàn bộ backend/src và frontend/src, kiểm cú pháp JS backend và đọc sâu có chọn lọc. Không tuyên bố đọc thủ công mọi dòng. Chưa chạy trọn đường UI → API → DB do thiếu dependencies và schema nền. Tệp môi trường chỉ kiểm tra sự hiện diện và tên biến. Media, dist, kết quả tải cũ và lịch sử Git chỉ kiểm kê, Git không giải nén. Không chạy seed hay pipeline.

| Nhóm | Đã đối chiếu tĩnh | BLOCKED hoặc cần làm tiếp |
|---|---|---|
| Portal, đăng ký, người dùng, hồ sơ | JWT, OTP, tenant, CRUD, ưu tiên vai trò | Mail, Google, hết phiên QA-01 |
| Chi nhánh, phòng, lớp, nhân sự | Phân công, khóa lớp, giới hạn sĩ số | Hai phiên đồng thời QA-02 |
| Lịch và điểm danh | Xung đột, lịch sử, ghi attendance | Múi giờ, đồng bộ sau sửa QA-03 |
| Ngân hàng, đề thi, làm bài | Query, autosave, nộp và deadline | FK thực, mic và mạng QA-04/05 |
| AI và giáo viên | Prompt, rubric, giao dịch, lịch sử, thử hàm | Provider và công bố thực QA-06/07 |
| Experiment, trial, dashboard | Lọc cặp, công thức, fallback | Không tái lập dữ liệu nghiên cứu QA-08 |
| Bài tập, ngân hàng riêng, adaptive | Route, khóa submission, chạy mô phỏng IRT | Giao nhiều lớp, khôi phục phiên QA-09 |
| Học phí, chi phí, PayOS | Đợt thu, khóa đơn, rollback | Đối soát sandbox QA-10 |
| Thông báo, SSE, nhật ký, settings, trang công khai | Route, heartbeat, proxy | Trình duyệt, bàn phím, reconnect QA-11 |
| Docker, workflow và k6 | YAML, lệnh cài đặt, ngưỡng | Build, tải, backup QA-12/13 |

Các trang phụ và thành phần dùng chung có trong chỉ mục dưới đây mới được quét cấu trúc nếu không có mô tả sâu hơn trong báo cáo. Chưa đánh giá trực quan từng màn hình.

## Thư mục

| Thư mục | Tệp | Dòng quét |
|---|---:|---:|
| .github/workflows | 2 | 322 |
| . | 8 | 1523 |
| backend | 10 | 3806 |
| backend/src | 1 | 135 |
| backend/src/config | 3 | 400 |
| backend/src/config/migrations | 10 | 287 |
| backend/src/constants | 1 | 62 |
| backend/src/controllers | 16 | 1310 |
| backend/src/middlewares | 2 | 221 |
| backend/src/routes | 1 | 319 |
| backend/src/scripts | 1 | 79 |
| backend/src/services | 21 | 7956 |
| backend/src/services/homework | 9 | 1378 |
| backend/src/services/irt | 3 | 140 |
| backend/src/services/notificationPush | 3 | 56 |
| backend/src/utils | 1 | 41 |
| backend/test | 1 | 24 |
| backend/uploads/exams | 48 | 0 |
| backend/uploads/recordings | 4 | 0 |
| frontend | 10 | 4452 |
| frontend/dist/assets | 2 | 0 |
| frontend/dist | 1 | 0 |
| frontend/src | 4 | 586 |
| frontend/src/api | 1 | 2 |
| frontend/src/components/common | 3 | 405 |
| frontend/src/components/layout | 2 | 200 |
| frontend/src/config | 1 | 170 |
| frontend/src/hooks | 3 | 171 |
| frontend/src/pages | 2 | 157 |
| frontend/src/pages/admin | 1 | 289 |
| frontend/src/pages/attendance | 2 | 599 |
| frontend/src/pages/auth | 3 | 912 |
| frontend/src/pages/branches | 2 | 370 |
| frontend/src/pages/classes | 2 | 970 |
| frontend/src/pages/dashboard | 1 | 554 |
| frontend/src/pages/dev | 1 | 96 |
| frontend/src/pages/exams | 6 | 3285 |
| frontend/src/pages/expenses | 1 | 241 |
| frontend/src/pages/homework | 3 | 353 |
| frontend/src/pages/homework/assignments/components | 3 | 387 |
| frontend/src/pages/homework/assignments/hooks | 1 | 106 |
| frontend/src/pages/homework/assignments/utils | 1 | 88 |
| frontend/src/pages/homework/form/components | 6 | 973 |
| frontend/src/pages/homework/form/hooks | 1 | 248 |
| frontend/src/pages/homework/form/utils | 3 | 94 |
| frontend/src/pages/homework/take/components | 8 | 477 |
| frontend/src/pages/homework/take/hooks | 1 | 255 |
| frontend/src/pages/homework/take/utils | 1 | 12 |
| frontend/src/pages/portal | 1 | 778 |
| frontend/src/pages/portal/dashboard | 6 | 715 |
| frontend/src/pages/profile | 1 | 29 |
| frontend/src/pages/schedules | 1 | 1001 |
| frontend/src/pages/student | 6 | 997 |
| frontend/src/pages/tuition | 2 | 1056 |
| frontend/src/pages/users | 5 | 1319 |
| frontend/src/styles | 1 | 1160 |
| k6-benchmark | 3 | 281 |
| k6-benchmark/results/50vu-ab | 18 | 0 |

## API trong backend/src/routes/index.js

Trích khai báo trực tiếp và requireRole trên cùng dòng. Dấu ∗ cần xem thêm middleware, không đồng nghĩa truy cập công khai.

| Dòng | Phương thức | Đường dẫn | Vai trò |
|---:|---|---|---|
| 138 | post | `/portal/find-tenant` | ∗ |
| 139 | post | `/portal/send-otp` | ∗ |
| 140 | post | `/portal/verify-otp` | ∗ |
| 141 | get | `/portal/preview-slug` | ∗ |
| 148 | post | `/auth/login` | ∗ |
| 149 | post | `/auth/google` | ∗ |
| 150 | get | `/auth/me` | ∗ |
| 154 | get | `/users` | 'admin', 'staff' |
| 155 | get | `/users/:id` | ∗ |
| 156 | post | `/users` | 'admin', 'staff' |
| 157 | put | `/users/:id` | ∗ |
| 158 | patch | `/users/:id/toggle-status` | 'admin' |
| 159 | post | `/users/:id/reset-password` | 'admin' |
| 160 | post | `/users/change-password` | ∗ |
| 161 | delete | `/users/:id` | 'admin' |
| 164 | get | `/branches` | 'admin', 'staff', 'teacher' |
| 165 | get | `/branches/:id` | 'admin', 'staff', 'teacher' |
| 166 | post | `/branches` | 'admin' |
| 167 | put | `/branches/:id` | 'admin' |
| 168 | delete | `/branches/:id` | 'admin' |
| 169 | post | `/branches/:id/rooms` | 'admin' |
| 170 | put | `/branches/:id/rooms/:roomId` | 'admin' |
| 171 | delete | `/branches/:id/rooms/:roomId` | 'admin' |
| 174 | get | `/classes` | ∗ |
| 175 | get | `/classes/next-code` | 'admin', 'staff' |
| 176 | get | `/classes/:id` | ∗ |
| 177 | post | `/classes` | 'admin', 'staff' |
| 178 | put | `/classes/:id` | 'admin', 'staff' |
| 179 | delete | `/classes/:id` | 'admin' |
| 180 | post | `/classes/:id/students` | 'admin', 'staff' |
| 181 | delete | `/classes/:id/students/:studentId` | 'admin', 'staff' |
| 182 | get | `/students/:studentId/classes` | ∗ |
| 185 | get | `/schedules` | ∗ |
| 186 | get | `/schedules/upcoming` | ∗ |
| 187 | get | `/classes/:classId/schedules` | ∗ |
| 188 | post | `/classes/:classId/schedules/preview` | 'admin', 'staff' |
| 189 | post | `/classes/:classId/schedules/generate` | 'admin', 'staff' |
| 190 | get | `/schedules/:id` | ∗ |
| 191 | put | `/schedules/:id` | 'admin', 'staff' |
| 192 | patch | `/schedules/:id/cancel` | 'admin', 'staff' |
| 193 | get | `/schedules/:id/history` | ∗ |
| 196 | get | `/schedules/:scheduleId/attendance` | ∗ |
| 197 | post | `/schedules/:scheduleId/attendance` | ∗ |
| 198 | get | `/students/:studentId/attendance` | ∗ |
| 201 | get | `/fee-templates` | 'admin', 'staff' |
| 202 | post | `/fee-templates` | 'admin', 'staff' |
| 203 | put | `/fee-templates/:id` | 'admin' |
| 206 | get | `/fee-collections` | 'admin', 'staff' |
| 207 | get | `/fee-collections/:id` | 'admin', 'staff' |
| 208 | post | `/fee-collections` | 'admin', 'staff' |
| 209 | patch | `/fee-collections/:id/activate` | 'admin', 'staff' |
| 210 | patch | `/fee-collections/:id/close` | 'admin', 'staff' |
| 211 | patch | `/fee-collections/:id/cancel` | 'admin' |
| 214 | post | `/fee-items/:itemId/pay` | 'admin', 'staff' |
| 215 | get | `/fee-items/:itemId/history` | ∗ |
| 216 | patch | `/fee-transactions/:id/cancel` | 'admin' |
| 219 | get | `/students/:studentId/fee-collections` | ∗ |
| 222 | get | `/expenses` | 'admin', 'staff' |
| 223 | post | `/expenses` | 'admin', 'staff' |
| 224 | put | `/expenses/:id` | 'admin', 'staff' |
| 225 | delete | `/expenses/:id` | 'admin' |
| 229 | post | `/payments/webhook` | ∗ |
| 231 | post | `/payments/create-link` | 'student' |
| 233 | get | `/payments/status/:orderCode` | ∗ |
| 235 | get | `/payments/my-orders` | 'student' |
| 239 | get | `/exam-formats` | ∗ |
| 240 | get | `/exam-ai-config` | 'admin', 'teacher' |
| 241 | get | `/exam-ai-quota` | 'admin', 'teacher' |
| 242 | post | `/exam-media` | 'admin', 'staff', 'teacher' |
| 243 | get | `/exam-question-groups` | 'admin', 'staff', 'teacher' |
| 244 | get | `/exam-questions` | 'admin', 'staff', 'teacher' |
| 245 | get | `/exam-questions/:id` | 'admin', 'staff', 'teacher' |
| 246 | post | `/exam-questions` | 'admin', 'staff', 'teacher' |
| 247 | put | `/exam-questions/:id` | 'admin', 'staff', 'teacher' |
| 248 | delete | `/exam-questions/:id` | 'admin' |
| 249 | get | `/exam-sets` | 'admin', 'staff', 'teacher' |
| 250 | get | `/exam-sets/:id` | 'admin', 'staff', 'teacher' |
| 251 | post | `/exam-sets` | 'admin', 'staff' |
| 252 | put | `/exam-sets/:id` | 'admin', 'staff' |
| 253 | post | `/exam-sets/generate` | 'admin', 'staff' |
| 254 | delete | `/exam-sets/:id` | 'admin' |
| 255 | get | `/mock-exams` | ∗ |
| 256 | get | `/mock-exams/:id` | ∗ |
| 257 | post | `/mock-exams` | 'admin', 'staff' |
| 258 | put | `/mock-exams/:id` | 'admin', 'staff' |
| 259 | delete | `/mock-exams/:id` | 'admin' |
| 260 | post | `/mock-exam-students/:mockExamStudentId/start` | ∗ |
| 261 | post | `/mock-exam-students/:mockExamStudentId/reset-in-progress` | ∗ |
| 262 | post | `/mock-exam-students/:mockExamStudentId/save-answer` | ∗ |
| 263 | post | `/mock-exam-students/:mockExamStudentId/save-answers` | ∗ |
| 264 | post | `/mock-exam-students/:mockExamStudentId/recording` | ∗ |
| 266 | post | `/mock-exam-students/:mockExamStudentId/submit` | ∗ |
| 267 | patch | `/mock-exam-students/:mockExamStudentId/grade` | 'admin', 'teacher' |
| 268 | post | `/mock-exam-students/:mockExamStudentId/ai-grade` | 'admin', 'teacher' |
| 269 | get | `/mock-exam-students/:mockExamStudentId/grading-history` | 'admin', 'teacher' |
| 270 | post | `/mock-exam-students/:mockExamStudentId/publish-grade` | 'admin', 'teacher' |
| 273 | post | `/ai-grading-trials/import` | 'admin', 'teacher' |
| 274 | get | `/ai-grading-trials` | 'admin', 'teacher' |
| 275 | get | `/ai-grading-trials/:batchId` | 'admin', 'teacher' |
| 276 | post | `/ai-grading-trials/:batchId/run` | 'admin', 'teacher' |
| 277 | get | `/ai-grading-trials/:batchId/compare` | 'admin', 'teacher' |
| 278 | patch | `/ai-grading-trial-rows/:rowId/teacher-score` | 'admin', 'teacher' |
| 280 | post | `/ai-grading-trials/:batchId/experiments` | 'admin', 'teacher' |
| 281 | get | `/ai-grading-trials/:batchId/experiments` | 'admin', 'teacher' |
| 282 | get | `/ai-grading-trials/:batchId/experiments/report` | 'admin', 'teacher' |
| 283 | get | `/ai-grading-experiments/:experimentId` | 'admin', 'teacher' |
| 284 | post | `/ai-grading-experiments/:experimentId/stop` | 'admin', 'teacher' |
| 285 | delete | `/ai-grading-experiments/:experimentId` | 'admin', 'teacher' |
| 288 | get | `/dashboard` | ∗ |
| 291 | get | `/homework-assignments` | ∗ |
| 292 | get | `/homework-assignments/:id` | ∗ |
| 293 | post | `/homework-assignments` | 'admin', 'teacher' |
| 294 | put | `/homework-assignments/:id` | 'admin', 'teacher' |
| 295 | delete | `/homework-assignments/:id` | 'admin', 'teacher' |
| 296 | post | `/homework-assignments/:id/submit` | ∗ |
| 297 | patch | `/homework-submissions/:submissionId/grade` | 'admin', 'teacher' |
| 299 | get | `/homework-question-bank` | 'admin', 'teacher' |
| 300 | post | `/homework-question-bank` | 'admin', 'teacher' |
| 301 | post | `/homework-question-bank/bulk` | 'admin', 'teacher' |
| 302 | put | `/homework-question-bank/:id` | 'admin', 'teacher' |
| 303 | delete | `/homework-question-bank/:id` | 'admin', 'teacher' |
| 304 | get | `/homework-question-bank/:id/usage` | 'admin', 'teacher' |
| 305 | post | `/homework-assignments/:id/adaptive/start` | ∗ |
| 306 | post | `/homework-adaptive-sessions/:sessionId/answer` | ∗ |
| 308 | get | `/notifications` | ∗ |
| 309 | get | `/notifications/unread-count` | ∗ |
| 310 | patch | `/notifications/:id/read` | ∗ |
| 311 | patch | `/notifications/read-all` | ∗ |
| 312 | get | `/notifications/stream` | ∗ |
| 313 | get | `/homework-assignments/:id/preview` | ∗ |
| 316 | get | `/activity-logs` | 'admin' |
| 317 | get | `/activity-logs/actors` | 'admin' |

## Chỉ mục tĩnh

Đếm dòng có từ khóa sau khi bỏ dòng bắt đầu bằng //, không phải số truy vấn thực thi.

| Tệp | Dòng | await | catch | SQL DML | useEffect |
|---|---:|---:|---:|---:|---:|
| backend/eslint.config.js | 46 | 0 | 0 | 0 | 0 |
| backend/server.js | 52 | 4 | 3 | 1 | 0 |
| backend/test-irt.js | 44 | 0 | 0 | 0 | 0 |
| backend/src/app.js | 135 | 4 | 4 | 4 | 0 |
| backend/src/config/database.js | 33 | 0 | 0 | 0 | 0 |
| backend/src/config/exam.config.js | 114 | 0 | 0 | 0 | 0 |
| backend/src/config/migrate.js | 253 | 9 | 2 | 31 | 0 |
| backend/src/config/migrations/20260906_ai_vstep_grading.sql | 115 | 0 | 0 | 19 | 0 |
| backend/src/config/migrations/20260907_gemini_grading.sql | 3 | 0 | 0 | 0 | 0 |
| backend/src/config/migrations/20260917_ai_grading_trials.sql | 41 | 0 | 0 | 4 | 0 |
| backend/src/config/migrations/20260917_writing_feedback_fields.sql | 6 | 0 | 0 | 0 | 0 |
| backend/src/config/migrations/20260918_ai_grading_quota.sql | 9 | 0 | 0 | 1 | 0 |
| backend/src/config/migrations/20261009_ai_grading_experiments.sql | 52 | 0 | 0 | 6 | 0 |
| backend/src/config/migrations/add_debt_at_close.sql | 8 | 0 | 0 | 0 | 0 |
| backend/src/config/migrations/add_google_id.sql | 5 | 0 | 0 | 0 | 0 |
| backend/src/config/migrations/add_otp_table.sql | 17 | 0 | 0 | 0 | 0 |
| backend/src/config/migrations/add_payment_orders.sql | 31 | 0 | 0 | 0 | 0 |
| backend/src/constants/index.js | 62 | 0 | 0 | 0 | 0 |
| backend/src/controllers/activityLog.controller.js | 23 | 2 | 2 | 0 | 0 |
| backend/src/controllers/aiGradingExperiment.controller.js | 46 | 6 | 6 | 0 | 0 |
| backend/src/controllers/aiGradingTrial.controller.js | 46 | 6 | 6 | 0 | 0 |
| backend/src/controllers/auth.controller.js | 112 | 7 | 7 | 0 | 0 |
| backend/src/controllers/branch.controller.js | 63 | 8 | 8 | 0 | 0 |
| backend/src/controllers/class.controller.js | 86 | 9 | 9 | 0 | 0 |
| backend/src/controllers/dashboard.controller.js | 14 | 1 | 1 | 0 | 0 |
| backend/src/controllers/exam.controller.js | 99 | 27 | 31 | 0 | 0 |
| backend/src/controllers/fee.controller.js | 129 | 21 | 18 | 7 | 0 |
| backend/src/controllers/homework.controller.js | 81 | 8 | 8 | 0 | 0 |
| backend/src/controllers/homeworkAdaptive.controller.js | 23 | 2 | 2 | 0 | 0 |
| backend/src/controllers/homeworkQuestionBank.controller.js | 58 | 6 | 6 | 0 | 0 |
| backend/src/controllers/notification.controller.js | 62 | 4 | 5 | 0 | 0 |
| backend/src/controllers/payos.controller.js | 89 | 4 | 4 | 0 | 0 |
| backend/src/controllers/schedule.controller.js | 251 | 23 | 13 | 9 | 0 |
| backend/src/controllers/user.controller.js | 128 | 11 | 8 | 0 | 0 |
| backend/src/middlewares/auth.middleware.js | 200 | 8 | 7 | 12 | 0 |
| backend/src/middlewares/authenticateStream.js | 21 | 1 | 1 | 1 | 0 |
| backend/src/routes/index.js | 319 | 0 | 0 | 0 | 0 |
| backend/src/scripts/migrate-recordings.js | 79 | 3 | 1 | 2 | 0 |
| backend/src/services/activityLog.service.js | 123 | 4 | 2 | 5 | 0 |
| backend/src/services/aiGrading.service.js | 637 | 48 | 11 | 29 | 0 |
| backend/src/services/aiGradingExperiment.service.js | 888 | 51 | 14 | 17 | 0 |
| backend/src/services/aiGradingTrial.service.js | 182 | 20 | 2 | 14 | 0 |
| backend/src/services/auth.service.js | 76 | 4 | 0 | 3 | 0 |
| backend/src/services/branch.service.js | 106 | 11 | 0 | 11 | 0 |
| backend/src/services/class.service.js | 790 | 71 | 7 | 56 | 0 |
| backend/src/services/dashboard.service.js | 357 | 3 | 19 | 31 | 0 |
| backend/src/services/email.service.js | 109 | 1 | 1 | 0 | 0 |
| backend/src/services/exam.service.js | 1411 | 163 | 20 | 103 | 0 |
| backend/src/services/examScoring.js | 35 | 0 | 0 | 0 | 0 |
| backend/src/services/fee.service.js | 737 | 64 | 15 | 59 | 0 |
| backend/src/services/googleAuth.service.js | 67 | 5 | 0 | 3 | 0 |
| backend/src/services/homework.service.js | 3 | 0 | 0 | 0 | 0 |
| backend/src/services/homeworkAdaptive.service.js | 254 | 21 | 0 | 15 | 0 |
| backend/src/services/homeworkQuestionBank.service.js | 225 | 6 | 1 | 9 | 0 |
| backend/src/services/notification.service.js | 103 | 6 | 0 | 7 | 0 |
| backend/src/services/payos.service.js | 342 | 29 | 5 | 15 | 0 |
| backend/src/services/registration.service.js | 359 | 31 | 2 | 17 | 0 |
| backend/src/services/schedule.service.js | 567 | 33 | 1 | 26 | 0 |
| backend/src/services/user.service.js | 585 | 60 | 7 | 42 | 0 |
| backend/src/services/homework/crud.service.js | 434 | 42 | 11 | 19 | 0 |
| backend/src/services/homework/db-helpers.js | 35 | 2 | 0 | 3 | 0 |
| backend/src/services/homework/index.js | 19 | 0 | 0 | 0 | 0 |
| backend/src/services/homework/mappers.js | 138 | 0 | 0 | 0 | 0 |
| backend/src/services/homework/notify.service.js | 39 | 2 | 0 | 2 | 0 |
| backend/src/services/homework/query.service.js | 283 | 13 | 0 | 20 | 0 |
| backend/src/services/homework/shuffle.js | 81 | 1 | 0 | 1 | 0 |
| backend/src/services/homework/submission.service.js | 296 | 24 | 3 | 14 | 0 |
| backend/src/services/homework/utils.js | 53 | 0 | 1 | 0 | 0 |
| backend/src/services/irt/ability.js | 78 | 0 | 0 | 0 | 0 |
| backend/src/services/irt/core.js | 32 | 0 | 0 | 0 | 0 |
| backend/src/services/irt/itemSelector.js | 30 | 0 | 0 | 0 | 0 |
| backend/src/services/notificationPush/index.js | 13 | 0 | 0 | 0 | 0 |
| backend/src/services/notificationPush/registry.js | 26 | 0 | 0 | 0 | 0 |
| backend/src/services/notificationPush/sse.pusher.js | 17 | 0 | 1 | 0 | 0 |
| backend/src/utils/tenantGuard.js | 41 | 1 | 0 | 1 | 0 |
| backend/test/examScoring.test.js | 24 | 0 | 0 | 0 | 0 |
| frontend/vite.config.ts | 25 | 0 | 0 | 0 | 0 |
| frontend/src/App.tsx | 294 | 0 | 0 | 0 | 0 |
| frontend/src/api.ts | 278 | 0 | 0 | 0 | 0 |
| frontend/src/main.tsx | 13 | 0 | 0 | 0 | 0 |
| frontend/src/vite-env.d.ts | 1 | 0 | 0 | 0 | 0 |
| frontend/src/api/index.ts | 2 | 0 | 0 | 0 | 0 |
| frontend/src/components/common/ChangePasswordModal.tsx | 117 | 1 | 1 | 0 | 0 |
| frontend/src/components/common/SecureAudio.tsx | 115 | 2 | 1 | 0 | 2 |
| frontend/src/components/common/index.tsx | 173 | 0 | 0 | 0 | 0 |
| frontend/src/components/layout/MainLayout.tsx | 14 | 0 | 0 | 0 | 0 |
| frontend/src/components/layout/Sidebar.tsx | 186 | 0 | 1 | 0 | 2 |
| frontend/src/config/roleConfig.tsx | 170 | 0 | 0 | 0 | 0 |
| frontend/src/hooks/useAuth.tsx | 114 | 0 | 2 | 0 | 2 |
| frontend/src/hooks/useNotificationStream.ts | 29 | 0 | 1 | 0 | 2 |
| frontend/src/hooks/useUnreadNotificationCount.ts | 28 | 0 | 0 | 0 | 2 |
| frontend/src/pages/LandingPage.tsx | 116 | 0 | 0 | 0 | 0 |
| frontend/src/pages/SettingsPage.tsx | 41 | 0 | 0 | 0 | 0 |
| frontend/src/pages/admin/ActivityLogPage.tsx | 289 | 1 | 1 | 0 | 3 |
| frontend/src/pages/attendance/AttendancePage.tsx | 245 | 1 | 2 | 0 | 4 |
| frontend/src/pages/attendance/AttendanceTakePage.tsx | 354 | 3 | 3 | 0 | 3 |
| frontend/src/pages/auth/PortalLogin.tsx | 86 | 1 | 1 | 0 | 0 |
| frontend/src/pages/auth/RegisterPage.tsx | 650 | 3 | 4 | 0 | 6 |
| frontend/src/pages/auth/TenantLogin.tsx | 176 | 2 | 2 | 0 | 0 |
| frontend/src/pages/branches/BranchDetailPage.tsx | 188 | 4 | 3 | 0 | 2 |
| frontend/src/pages/branches/BranchesPage.tsx | 182 | 4 | 3 | 0 | 2 |
| frontend/src/pages/classes/ClassDetailPage.tsx | 391 | 3 | 4 | 0 | 3 |
| frontend/src/pages/classes/ClassesPage.tsx | 579 | 8 | 6 | 0 | 6 |
| frontend/src/pages/dashboard/Dashboard.tsx | 554 | 0 | 1 | 0 | 2 |
| frontend/src/pages/dev/AdaptiveTestPage.tsx | 96 | 2 | 2 | 0 | 0 |
| frontend/src/pages/exams/AiGradingExperimentPanel.tsx | 463 | 4 | 3 | 0 | 4 |
| frontend/src/pages/exams/AiGradingTrialPage.tsx | 278 | 9 | 2 | 0 | 2 |
| frontend/src/pages/exams/ExamSetsPage.tsx | 47 | 5 | 2 | 0 | 3 |
| frontend/src/pages/exams/MockExamsPage.tsx | 757 | 16 | 6 | 0 | 4 |
| frontend/src/pages/exams/QuestionBankPage.tsx | 557 | 9 | 3 | 0 | 3 |
| frontend/src/pages/exams/StudentMockExamTakePage.tsx | 1183 | 10 | 10 | 0 | 13 |
| frontend/src/pages/expenses/ExpensesPage.tsx | 241 | 4 | 3 | 0 | 2 |
| frontend/src/pages/homework/HomeworkAssignmentsPage.tsx | 179 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/HomeworkFormPage.tsx | 30 | 0 | 0 | 0 | 2 |
| frontend/src/pages/homework/HomeworkTakePage.tsx | 144 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/assignments/components/GradeStudentModal.tsx | 239 | 3 | 3 | 0 | 2 |
| frontend/src/pages/homework/assignments/components/HomeworkDetailModal.tsx | 86 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/assignments/components/HomeworkSubmitButton.tsx | 62 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/assignments/hooks/useHomeworkAssignments.ts | 106 | 4 | 1 | 0 | 2 |
| frontend/src/pages/homework/assignments/utils/homeworkAssignments.helpers.ts | 88 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/form/components/BankPickerModal.tsx | 205 | 1 | 1 | 0 | 3 |
| frontend/src/pages/homework/form/components/ClassPickerModal.tsx | 186 | 1 | 1 | 0 | 3 |
| frontend/src/pages/homework/form/components/ConfigTab.tsx | 116 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/form/components/HomeworkFormBody.tsx | 262 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/form/components/QuestionEditor.tsx | 133 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/form/components/SecurityTab.tsx | 71 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/form/hooks/useHomeworkForm.ts | 248 | 3 | 2 | 0 | 0 |
| frontend/src/pages/homework/form/utils/homework.constants.ts | 9 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/form/utils/homework.helpers.ts | 69 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/form/utils/homework.types.ts | 16 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/take/components/AdaptiveHomeworkTaker.tsx | 111 | 1 | 1 | 0 | 2 |
| frontend/src/pages/homework/take/components/HomeworkTakeHero.tsx | 78 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/take/components/PasswordGate.tsx | 46 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/take/components/ProgressRing.tsx | 23 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/take/components/QuestionCard.tsx | 102 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/take/components/ScoreSummaryCard.tsx | 62 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/take/components/SubmitBar.tsx | 38 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/take/components/TimeUpScreen.tsx | 17 | 0 | 0 | 0 | 0 |
| frontend/src/pages/homework/take/hooks/useHomeworkTake.ts | 255 | 5 | 4 | 0 | 5 |
| frontend/src/pages/homework/take/utils/homeworkTake.helpers.ts | 12 | 0 | 0 | 0 | 0 |
| frontend/src/pages/portal/RoleDashboard.tsx | 778 | 0 | 0 | 0 | 0 |
| frontend/src/pages/portal/dashboard/AdminDashboard.tsx | 162 | 0 | 0 | 0 | 0 |
| frontend/src/pages/portal/dashboard/StaffDashboard.tsx | 68 | 0 | 0 | 0 | 0 |
| frontend/src/pages/portal/dashboard/StudentDashboard.tsx | 159 | 0 | 0 | 0 | 0 |
| frontend/src/pages/portal/dashboard/TeacherDashboard.tsx | 174 | 0 | 0 | 0 | 0 |
| frontend/src/pages/portal/dashboard/shared.tsx | 126 | 0 | 0 | 0 | 0 |
| frontend/src/pages/portal/dashboard/useDashboardData.ts | 26 | 0 | 0 | 0 | 2 |
| frontend/src/pages/profile/ProfilePage.tsx | 29 | 0 | 0 | 0 | 0 |
| frontend/src/pages/schedules/SchedulesPage.tsx | 1001 | 8 | 10 | 0 | 8 |
| frontend/src/pages/student/HomeworkPreviewPage.tsx | 75 | 0 | 0 | 0 | 2 |
| frontend/src/pages/student/NotificationsPage.tsx | 125 | 3 | 1 | 0 | 2 |
| frontend/src/pages/student/PaymentResultPage.tsx | 137 | 0 | 1 | 0 | 2 |
| frontend/src/pages/student/PlaceholderPage.tsx | 12 | 0 | 0 | 0 | 0 |
| frontend/src/pages/student/StudentAttendancePage.tsx | 32 | 0 | 1 | 0 | 2 |
| frontend/src/pages/student/StudentFeesPage.tsx | 616 | 2 | 3 | 0 | 3 |
| frontend/src/pages/tuition/FeeTemplatesPage.tsx | 101 | 4 | 3 | 0 | 2 |
| frontend/src/pages/tuition/TuitionPage.tsx | 955 | 6 | 8 | 0 | 6 |
| frontend/src/pages/users/RolePages.tsx | 290 | 5 | 5 | 0 | 4 |
| frontend/src/pages/users/StaffDetailPage.tsx | 92 | 0 | 1 | 0 | 2 |
| frontend/src/pages/users/StudentDetailPage.tsx | 182 | 0 | 4 | 0 | 3 |
| frontend/src/pages/users/TeacherDetailPage.tsx | 95 | 0 | 1 | 0 | 2 |
| frontend/src/pages/users/UsersPage.tsx | 660 | 5 | 8 | 0 | 6 |
| frontend/src/styles/global.css | 1160 | 0 | 0 | 0 | 0 |
| k6-benchmark/seed-loadtest.js | 112 | 9 | 2 | 0 | 0 |
| k6-benchmark/vstep-workflow.js | 166 | 0 | 1 | 0 | 0 |
