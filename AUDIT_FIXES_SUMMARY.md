# BÁO CÁO TỔNG HỢP CÁC LỖI ĐÃ SỬA THEO KẾT QUẢ AUDIT
**Hệ Thống Quản Lý Trung Tâm Ngoại Ngữ**  
*Thời gian thực hiện:* 26/10/2026  
*Phạm vi:* Sửa lỗi toàn diện từ Sprint 0 đến Sprint 4 dựa trên kết quả kiểm toán (Audit Report).

---

## 📑 BẢNG TỔNG HỢP THEO MỨC ĐỘ ƯU TIÊN

| Mã | Mức độ | Phân loại | Tóm tắt lỗi | Trạng thái |
|:---:|:---:|:---:|:---|:---:|
| **C1** | Critical (P0) | Security | Lộ secrets/key trong `.env` và Docker image không có `.dockerignore` | ✅ Đã khắc phục |
| **C2** | Critical (P0) | Security | Leo thang quyền hạn khi tạo tài khoản người dùng (`roles` không whitelist) | ✅ Đã khắc phục |
| **C3** | Critical (P0) | Cheat/Data | Lộ trường `correct_answer` trong API trả về bài tập cho học viên qua DevTools | ✅ Đã khắc phục |
| **C4** | Critical (P0) | Security/IDOR | Thiếu kiểm tra quyền sở hữu Tenant (`tenantGuard`) tại các tài nguyên chéo | ✅ Đã khắc phục |
| **C5** | Critical (P0) | Data Breach | Thư mục `/uploads` được phục vụ công khai qua static middleware không cần xác thực | ✅ Đã khắc phục |
| **H1** | High (P1) | Security | Route cũ `/portal/register` không xác thực OTP, thiếu Rate Limiter | ✅ Đã khắc phục |
| **H2** | High (P1) | Security | Mật khẩu mặc định cứng `Default@123` trên toàn hệ thống | ✅ Đã khắc phục |
| **H3** | High (P1) | Logic/Cheat | Học viên có thể gửi `questionId` bất kỳ để dò đáp án bài tập tương thích (Adaptive) | ✅ Đã khắc phục |
| **H4** | High (P1) | Logic/Integrity | Cho phép sửa câu hỏi và cập nhật nháp khi bài tập/bài thi đã nộp | ✅ Đã khắc phục |
| **H5** | High (P1) | Performance | Luôn tự động sinh lại toàn bộ lịch học dù lịch tuần mẫu không hề thay đổi | ✅ Đã khắc phục |
| **H6** | High (P1) | Business Logic | Lệch ngày điểm danh do timezone UTC và thiếu kiểm tra enum trạng thái | ✅ Đã khắc phục |
| **H7** | High (P1) | Concurrency | Race condition tạo bài thi trùng lặp và thiếu khóa deadline làm bài | ✅ Đã khắc phục |
| **H8** | High (P1) | Financial | Lỗi giao dịch PayOS: Tiền vào tài khoản nhưng không ghi nhận công nợ do tách rời transaction | ✅ Đã khắc phục |
| **H9** | High (P1) | DevOps/CI | GitHub Actions CI chạy `npm ci` sai thư mục gốc khiến build thất bại | ✅ Đã khắc phục |
| **M1** | Medium (P2) | Database | Thiếu bảng theo dõi version migration khiến restart server có thể reset dữ liệu | ✅ Đã khắc phục |
| **M2** | Medium (P2) | DoS | Phân trang không giới hạn giá trị `limit` tối đa | ✅ Đã khắc phục |
| **M3** | Medium (P2) | Performance | Nhân dòng dữ liệu Cartesian product khi JOIN nhiều bảng 1-N trước GROUP BY | ✅ Đã khắc phục |
| **M5** | Medium (P2) | Financial | Đóng đợt thu học phí làm mất số liệu nợ quá khứ trong các báo cáo | ✅ Đã khắc phục |
| **M7** | Medium (P2) | Integrity | Xóa cứng tài khoản gây lỗi FK / mất lịch sử và `_genCode` gây trùng mã | ✅ Đã khắc phục |
| **M8** | Medium (P2) | Security | Error handler làm lộ chi tiết lỗi SQL và stack trace ra client | ✅ Đã khắc phục |
| **M11**| Medium (P2) | Frontend Bug | Interceptor slug của Axios so khớp sai prefix khi slug ngắn | ✅ Đã khắc phục |

---

## 🛠️ CHI TIẾT CÁC THAY ĐỔI THEO TỪNG GIAI ĐOẠN

### 🔴 SPRINT 0: Khẩn cấp – Khóa bảo mật & Rò rỉ dữ liệu (Critical)

#### 1. C1 – Xử lý Secrets & `.dockerignore`
- **File:** `backend/.dockerignore`, `backend/.env.example`
- **Nội dung:** 
  - Tạo `.dockerignore` để ngăn chặn đóng gói file `.env`, `node_modules`, và `uploads/` vào Docker image khi build trên CI/CD.
  - Chuẩn hóa template `.env.example` với các placeholder rõ ràng, không chứa các API key thực tế.

#### 2. C5 – Bảo vệ thư mục lưu trữ file `/uploads`
- **File:** `backend/src/app.js`, `backend/src/routes/index.js`
- **Nội dung:**
  - Xóa dòng `app.use('/uploads', express.static(...))` dùng public không cần token.
  - Xây dựng endpoint bảo mật có xác thực: `GET /uploads/:tenant/:filename` yêu cầu JWT token và kiểm tra quyền truy cập đúng tenant của người dùng.

#### 3. H1 – Loại bỏ Legacy Route & Bảo vệ đăng ký / đăng nhập
- **File:** `backend/src/routes/index.js`, `backend/src/services/registration.service.js`
- **Nội dung:**
  - Xóa bỏ route legacy `POST /portal/register` (cho phép tạo tenant mà không qua xác minh OTP).
  - Tích hợp `express-rate-limit` cho các endpoint nhạy cảm (`/portal/send-otp`, `/auth/login`).
  - Thay đổi cơ chế sinh mã OTP từ `Math.random()` sang `crypto.randomInt(100000, 999999)` đảm bảo tính ngẫu nhiên mật mã học. Loại bỏ việc log mã OTP ra terminal console.

---

### 🔴 SPRINT 1: Phân quyền & Chống gian lận thi cử (Critical)

#### 4. C2 – Chống leo thang đặc quyền (Privilege Escalation)
- **File:** `backend/src/services/user.service.js`
- **Nội dung:**
  - Thêm cơ chế whitelist quyền hạn khi khởi tạo user (`create`): Người tạo có quyền `staff` chỉ được gán các vai trò `['teacher', 'student', 'staff']`. Chỉ có tài khoản có role `admin` mới được phép tạo hoặc cấp role `admin`.

#### 5. C3 – Lọc bỏ đáp án `correct_answer` trong đề thi/bài tập học viên
- **File:** `backend/src/services/homework/mappers.js`, `backend/src/services/homework/query.service.js`
- **Nội dung:**
  - Tách hàm DTO `camelQuestionForStudent(row, canRevealAnswers)`: Loại bỏ hoàn toàn trường `correct_answer`, `metadata` nội bộ trước khi trả response về client.
  - Học viên không thể F12 / DevTools để xem trước đáp án khi chưa nộp bài.

#### 6. C4 – Bảo vệ ranh giới Tenant (Tenant Isolation Helper)
- **File:** `backend/src/utils/tenantGuard.js` và các service: `fee.service.js`, `class.service.js`, `exam.service.js`, `schedule.service.js`, `branch.service.js`
- **Nội dung:**
  - Xây dựng helper chuẩn hóa `assertBelongsToTenant` và `assertSingleBelongsToTenant`.
  - Áp dụng kiểm tra quyền sở hữu tenant cho các tham số ngoại lai như: `classId`, `teacherId`, `roomId`, `questionId` khi lập lịch, tạo đợt thu học phí, và cấu hình đề thi.

---

### 🟠 SPRINT 2: Tính toàn vẹn nghiệp vụ & Tài chính (High)

#### 7. H8 – Giao dịch PayOS nguyên tử (Atomic Transaction)
- **File:** `backend/src/services/payos.service.js`
- **Nội dung:**
  - Bọc thao tác `UPDATE payment_orders (status='paid')` và `feeService.recordPayment(...)` trong cùng một Database Transaction (`BEGIN ... COMMIT / ROLLBACK`).
  - Kiểm tra đối chiếu số tiền thực nhận từ Webhook phải trùng khớp với số tiền trên đơn hàng trong CSDL trước khi xác nhận.
  - Bổ sung xác thực quyền sở hữu đơn hàng (`student_id === req.user.id`) tại endpoint tra cứu `getOrderStatus`.

#### 8. H3 – Khắc phục gian lận bài tập tương thích (Adaptive Homework)
- **File:** `backend/src/services/homeworkAdaptive.service.js`
- **Nội dung:**
  - Xác thực phiên làm bài: Kiểm tra bài tập tồn tại, trạng thái `published` và học viên đã được phân công lớp.
  - Khi nộp câu trả lời (`answer`): Bắt buộc `questionId` phải là câu hỏi vừa được hệ thống phát ra gần nhất (kiểm tra phần tử cuối trong `used_question_ids`).
  - Tự động lưu bản ghi tổng kết vào bảng `homework_submissions` khi hoàn thành phiên làm bài adaptive.

#### 9. H4 – Khóa trạng thái bài nộp (Submission State Machine)
- **File:** `backend/src/services/homework/submission.service.js`, `backend/src/services/homework/command.service.js`
- **Nội dung:**
  - Khi bài nộp đã ở trạng thái `'submitted'` hoặc `'graded'`, từ chối mọi yêu cầu ghi đè trạng thái về bản nháp (`isDraft = true`).
  - Khóa quyền sửa/xóa câu hỏi bài tập nếu bài tập đó đã có học viên bắt đầu nộp bài.

#### 10. H5 – Tối ưu hóa cập nhật lịch học tuần của lớp
- **File:** `backend/src/services/class.service.js`
- **Nội dung:**
  - So sánh chi tiết nội dung `weeklySchedules` cũ và mới. Chỉ kích hoạt hàm sinh lại lịch học (`regenerateSchedules`) khi thực sự có sự thay đổi về thứ trong tuần, giờ học hoặc phòng học.

#### 11. H6 – Chuẩn hóa múi giờ điểm danh & Enum trạng thái
- **File:** `backend/src/controllers/schedule.controller.js`
- **Nội dung:**
  - Thay thế việc dùng `toISOString().split('T')[0]` bằng tính toán ngày theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`) để không bị lệch ngày khi điểm danh vào buổi tối.
  - Kiểm tra nghiêm ngặt enum trạng thái điểm danh: Chỉ chấp nhận `['present', 'absent', 'late', 'excused']`.
  - Ẩn các trường thông tin nhạy cảm (số điện thoại, ngày sinh của học viên khác) đối với tài khoản học viên khi xem danh sách điểm danh.

#### 12. H7 – Khóa phiên thi & Máy trạng thái làm bài (Exam Concurrency)
- **File:** `backend/src/services/exam.service.js`
- **Nội dung:**
  - Bổ sung `SELECT ... FOR UPDATE` khi học viên bắt đầu làm bài (`startAttempt`), ngăn chặn gửi nhiều request đồng thời để tạo nhiều attempt gian lận.
  - Kiểm tra thời hạn deadline kết thúc bài thi (`end_time`), tự động từ chối nếu thời gian đã quá hạn.
  - Lọc whitelist các trường trả về khi lấy thông tin đề thi `getMockExam` (loại bỏ `explanation`, đáp án trước khi hoàn thành thi).

---

### 🟡 SPRINT 3 & 4: Tối ưu kỹ thuật, Hiệu năng & Hoàn thiện (Medium / Quality)

#### 13. M11 – Sửa lỗi phân tích tiền tố Slug trên Frontend
- **File:** `frontend/src/api.ts`
- **Nội dung:**
  - Thay thế kiểm tra `startsWith('/' + tenant + '/')` đơn giản bằng biểu thức chính quy chính xác `^/${escapedSlug}(/|$)` để so khớp segment đầu tiên của URL.
  - Tránh nhầm lẫn khi tên đường dẫn trùng tiền tố với tên slug của tenant.

#### 14. M2 – Giới hạn phân trang chống DoS (Safe Pagination Limit)
- **File:** `backend/src/services/user.service.js`, `backend/src/services/fee.service.js`, `backend/src/services/schedule.service.js`
- **Nội dung:**
  - Cố định hàm `safeLimit = Math.min(Math.max(parseInt(limit, 10) || default, 1), maxSafe)` (tối đa 100 hoặc 500 bản ghi tùy loại dữ liệu), loại bỏ khả năng gửi query tham số limit khổng lồ gây sập bộ nhớ Node.js.

#### 15. M5 – Bảo lưu số liệu nợ khi đóng đợt thu học phí
- **File:** `backend/src/services/fee.service.js`, `backend/src/config/migrations/add_debt_at_close.sql`
- **Nội dung:**
  - Tạo migration bổ sung cột `debt_at_close NUMERIC(12,2) DEFAULT 0` vào bảng `fee_collection_items`.
  - Khi quản trị viên đóng đợt thu (`closeCollection`), hệ thống tự động lưu snapshot số tiền còn nợ (`amount_due - amount_paid`) vào `debt_at_close`, giữ cho các báo cáo tài chính quá khứ luôn chính xác.

#### 16. M8 – Bảo vệ chi tiết lỗi nội bộ (Error Handling Sanitization)
- **File:** `backend/src/app.js`
- **Nội dung:**
  - Cập nhật middleware xử lý lỗi tập trung: Trong môi trường `production`, ẩn hoàn toàn `stack trace` và thông báo lỗi CSDL raw đối với lỗi 500, chỉ hiển thị thông báo chung `'Internal Server Error'`.

#### 17. H2 – Xóa bỏ mật khẩu mặc định `Default@123`
- **File:** `backend/src/services/user.service.js`, `frontend/src/pages/users/UsersPage.tsx`
- **Nội dung:**
  - **Backend:** Khi tạo user nếu không nhập mật khẩu, tự động gọi `_generateSecurePassword()` sinh mật khẩu ngẫu nhiên độ an toàn cao và trả về trường `temporaryPassword`.
  - **Frontend:** Xóa bỏ giá trị hardcode `Default@123`. Khi để trống trường mật khẩu, hệ thống hiển thị thông báo toast kèm mật khẩu tạm thời mới sinh để quản trị viên sao chép và gửi cho người dùng.

#### 18. M1 – Quản lý phiên bản Migration (`schema_migrations`)
- **File:** `backend/src/config/migrate.js`
- **Nội dung:**
  - Tạo bảng `schema_migrations (id, filename, executed_at)` để ghi lại lịch sử các file migration `.sql` đã chạy.
  - Các lần restart server tiếp theo sẽ kiểm tra bảng này và bỏ qua những file đã thực thi, ngăn chặn việc vô tình chạy lại các câu lệnh cập nhật dữ liệu (như lệnh UPDATE reset `grading_status` của bài thi).

#### 19. M7 – Xóa mềm (Soft Delete) & Ngăn trùng lặp mã định danh
- **File:** `backend/src/services/user.service.js`, `backend/src/config/migrate.js`
- **Nội dung:**
  - Bổ sung cột `deleted_at TIMESTAMPTZ NULL` cho bảng `users`.
  - Chuyển thao tác `delete()` từ `DELETE FROM users` sang cập nhật `is_active = FALSE, deleted_at = NOW()`. Toàn bộ dữ liệu điểm số, nộp bài tập, điểm danh và hóa đơn được bảo toàn trọn vẹn.
  - Trong hàm `getAll()`, tự động thêm điều kiện `(u.deleted_at IS NULL)` để ẩn người dùng đã xóa.
  - Sửa hàm `_genCode()`: Thay vì dùng `COUNT(*)`, hệ thống truy vấn số thứ tự lớn nhất hiện có qua `MAX(NULLIF(SUBSTRING(col FROM '[0-9]+'), '')::INTEGER) + 1`. Không bao giờ bị sinh trùng mã học viên/giáo viên khi có người dùng bị xóa.

#### 20. M3 – Khắc phục nhân dòng Cartesian Product (Tối ưu hiệu năng truy vấn)
- **File:** `backend/src/services/class.service.js`, `backend/src/services/schedule.service.js`
- **Nội dung:**
  - Loại bỏ các phép `LEFT JOIN` nhiều bảng quan hệ 1-N cùng lúc trước khi `GROUP BY` (tránh tạo ra hàng nghìn dòng bản ghi ảo trong RAM).
  - Sử dụng cú pháp `LEFT JOIN LATERAL (...)` để tính toán độc lập số lượng học viên, số buổi học, số lượt điểm danh cho từng dòng được phân trang.

#### 21. H9 – Khắc phục cấu hình CI/CD Pipeline
- **File:** `.github/workflows/node.js.yml`
- **Nội dung:**
  - Sửa lại các bước chạy `npm ci` và build trong file workflow: Di chuyển vào từng thư mục `cd backend` và `cd frontend` thay vì chạy tại thư mục root (nơi không có file `package.json`).

---

### 🛡️ SPRINT 5: Hoàn thiện thi thử, Bảo vệ Recording & Chuẩn hóa Deploy/CI

#### 1. Lỗi chặn làm bài thi (ReferenceError forSubmit)
- **File:** `backend/src/services/exam.service.js`
- **Nội dung:** 
  - Khai báo bổ sung tham số `forSubmit = false` vào chữ ký hàm `_getMockExamStudentForAttempt(client, tenantId, mockExamStudentId, forSubmit = false)`.
  - Khắc phục hoàn toàn lỗi `ReferenceError` khi bắt đầu thi, lưu đáp án tạm, nộp bài thi quá hạn và tiến trình tự động nộp bài (auto-submit job).

#### 2. Phân quyền đa tenant cho file ghi âm (`/uploads/recordings/*`)
- **File:** `backend/src/app.js`
- **Nội dung:**
  - Bắt buộc kiểm tra `tenant_id` theo database cho cả các vai trò quyền cao (`admin`, `staff`, `teacher`), ngăn chặn rò rỉ file ghi âm giữa các trung tâm/tenant khác nhau.
  - Học viên (`student`) bắt buộc kiểm tra đồng thời cả `tenant_id` và `student_id` (chỉ xem bản ghi của chính mình).

#### 3. Phát âm thanh ghi âm an toàn trên Frontend (`SecureAudio`)
- **File:** `frontend/src/components/common/SecureAudio.tsx`, `frontend/src/pages/exams/MockExamsPage.tsx`, `frontend/src/pages/exams/StudentMockExamTakePage.tsx`
- **Nội dung:**
  - Tạo component `SecureAudio` tự động đính kèm `Authorization: Bearer <token>` thông qua fetch Blob và `URL.createObjectURL`. Tự động thu hồi bộ nhớ bằng `URL.revokeObjectURL` khi unmount.
  - Thay thế các thẻ `<audio>` tĩnh tại trang giáo viên chấm bài (`MockExamsPage`) và trang học viên thi/nghe lại (`StudentMockExamTakePage`).
  - Khôi phục trạng thái `recordings` khi học viên reload trang làm bài thi.

#### 4. Script di chuyển bản ghi âm cũ (`migrate-recordings.js`)
- **File:** `backend/src/scripts/migrate-recordings.js`, `backend/package.json`
- **Nội dung:**
  - Tự động di chuyển các file âm thanh cũ từ `uploads/exams/` sang `uploads/recordings/`.
  - Cập nhật đường dẫn `recording_url` trong bảng `student_exam_answers`.
  - Thêm lệnh `npm run migrate:recordings`.

#### 5. Màn hình đổi mật khẩu người dùng
- **File:** `frontend/src/api.ts`, `frontend/src/components/common/ChangePasswordModal.tsx`, `frontend/src/components/layout/Sidebar.tsx`
- **Nội dung:**
  - Bổ sung `usersApi.changePassword` kết nối với `POST /api/:slug/users/change-password`.
  - Xây dựng giao diện `ChangePasswordModal` cho phép người dùng nhập mật khẩu cũ, mật khẩu mới (tối thiểu 6 ký tự) và xác nhận.
  - Tích hợp nút mở modal đổi mật khẩu ngay tại thanh Sidebar dưới góc người dùng.

#### 6. Đồng bộ biến môi trường Deploy & CI Lint Check (`no-undef`)
- **File:** `docker-compose.prod.yml`, `.github/workflows/production-cicd.yml`, `.github/workflows/node.js.yml`, `backend/eslint.config.js`
- **Nội dung:**
  - Truyền đầy đủ các biến API keys (Gemini AI, PayOS, SendGrid, Google OAuth) trong `docker-compose.prod.yml` và quy trình CI/CD.
  - Tự động chạy migration schema và recordings khi deploy server.
  - Thiết lập flat config ESLint (`eslint.config.js`) với quy tắc `no-undef: error` và tích hợp lệnh `npm run lint` vào quy trình GitHub Actions CI.

---

## 📁 CÁC FILE ĐÃ TẠO HOẶC CHỈNH SỬA

### 1. Backend
- `backend/.dockerignore` *(Tạo mới)*
- `backend/.env.example` *(Cập nhật)*
- `backend/eslint.config.js` *(Tạo mới: Flat config no-undef rule)*
- `backend/package.json` *(Sửa: scripts lint, migrate:recordings, devDependencies)*
- `backend/src/app.js` *(Sửa: C5 uploads auth, phân quyền tenant recording, M8 error handling)*
- `backend/src/routes/index.js` *(Sửa: H1 bỏ portal/register, uploadRecording multer riêng, bỏ route /files thừa)*
- `backend/src/config/migrate.js` *(Sửa: M1 schema_migrations, M7 deleted_at)*
- `backend/src/config/migrations/add_debt_at_close.sql` *(Tạo mới: M5 snapshot nợ)*
- `backend/src/scripts/migrate-recordings.js` *(Tạo mới: script di chuyển ghi âm cũ và update DB)*
- `backend/src/utils/tenantGuard.js` *(Tạo mới: C4 assertBelongsToTenant)*
- `backend/src/services/user.service.js` *(Sửa: C2 role whitelist, H2 auto password, M7 soft delete & _genCode, M2 pagination)*
- `backend/src/services/fee.service.js` *(Sửa: C4 tenant guard, M5 close collection snapshot)*
- `backend/src/services/class.service.js` *(Sửa: C4 tenant guard, H5 smart regenerate, M3 LATERAL join)*
- `backend/src/services/schedule.service.js` *(Sửa: C4 tenant guard _buildSessions, M3 LATERAL join)*
- `backend/src/controllers/schedule.controller.js` *(Sửa: H6 timezone Asia/Ho_Chi_Minh & enum validation)*
- `backend/src/controllers/exam.controller.js` *(Sửa: prefix URL recording sang /uploads/recordings/)*
- `backend/src/services/payos.service.js` *(Sửa: H8 atomic transaction, amount check, student_id check)*
- `backend/src/services/homework/mappers.js` *(Sửa: C3 camelQuestionForStudent)*
- `backend/src/services/homework/query.service.js` *(Sửa: C3 áp dụng mapper an toàn cho học viên)*
- `backend/src/services/homework/submission.service.js` *(Sửa: H4 khóa trạng thái submission)*
- `backend/src/services/homeworkAdaptive.service.js` *(Sửa: H3 xác thực câu hỏi và hoàn tất phiên)*
- `backend/src/services/exam.service.js` *(Sửa: thêm forSubmit vào _getMockExamStudentForAttempt, deadline lock, auto-submit)*
- `backend/server.js` *(Sửa: background job autoSubmitExpiredAttempts chạy định kỳ)*

### 2. Frontend
- `frontend/src/api.ts` *(Sửa: M11 regex tenant slug prefix, thêm usersApi.changePassword)*
- `frontend/src/components/common/SecureAudio.tsx` *(Tạo mới: component phát audio kèm Bearer token)*
- `frontend/src/components/common/ChangePasswordModal.tsx` *(Tạo mới: modal đổi mật khẩu)*
- `frontend/src/components/common/index.tsx` *(Export SecureAudio và ChangePasswordModal)*
- `frontend/src/components/layout/Sidebar.tsx` *(Thêm nút và trigger đổi mật khẩu)*
- `frontend/src/pages/users/UsersPage.tsx` *(Sửa: H2 xóa Default@123, hiển thị mật khẩu tạm thời)*
- `frontend/src/pages/exams/MockExamsPage.tsx` *(Sửa: dùng SecureAudio thay thẻ audio tĩnh)*
- `frontend/src/pages/exams/StudentMockExamTakePage.tsx` *(Sửa: dùng SecureAudio, khôi phục recordings state)*

### 3. Deploy & CI/CD
- `docker-compose.prod.yml` *(Bổ sung biến môi trường AI, PayOS, SendGrid, Google)*
- `.github/workflows/node.js.yml` *(Thêm bước npm run lint kiểm tra no-undef cho backend)*
- `.github/workflows/production-cicd.yml` *(Truyền secrets khi deploy và thêm bước migrate:recordings)*

---

## 🔍 KẾT QUẢ KIỂM THỬ XÁC NHẬN

1. **Kiểm tra ESLint Backend (`no-undef` validation):**
   - Lệnh: `npm --prefix backend run lint` (`npx eslint src/ server.js`)
   - Kết quả: **0 errors** – Không có biến undefined nào chưa khai báo.

2. **Cú pháp Backend (Node.js Syntax Validation):**
   - Lệnh: `node --check src/services/exam.service.js src/app.js src/controllers/exam.controller.js src/scripts/migrate-recordings.js server.js`
   - Kết quả: **Exit Code 0** – Toàn bộ các file backend chuẩn cú pháp.

3. **Kiểm tra biên dịch Frontend (TypeScript & Vite Production Build):**
   - Lệnh: `npm --prefix frontend run build` (`tsc && vite build`)
   - Kết quả: **Thành công 100%** – Không có lỗi type, bundle dist được build hoàn tất.
