# Kế hoạch sau phê duyệt

10 phase · 28 task · 130 giờ công. Một người thực hiện tuần tự, phụ thuộc thể hiện thứ tự an toàn, không bắt buộc gộp commit. Mỗi task một thay đổi có thể hoàn nguyên. Với POTENTIAL, tái hiện trước, dừng phần sửa nếu không tái hiện và lưu bằng chứng. Không chạy DDL trên dữ liệu thật. Thử phục hồi trên volume riêng. Đường dẫn mới là đề xuất.

## Phase 0 · Ghi nhận hiện trạng và đóng gói an toàn

Mục tiêu là ghi nhận hiện trạng và đóng gói an toàn. Dự kiến 5 giờ, rủi ro cao. Hoàn thành khi từng ca dưới đây đạt và có bằng chứng trong PROGRESS.

- [x] **P0.1 · BUG-001/002/009 · 2 giờ** — Đối chiếu hash, chụp cấu hình đã che, xác nhận phiên bản DDL và phạm vi Speaking với nhóm.
  - Phụ thuộc theo lịch đề xuất — Phê duyệt của chủ dự án.
  - Tệp — README.MD, docs/audit/PROGRESS.md.
  - Kiểm thử và nghiệm thu — Có biên bản phiên bản, dữ liệu giả và quyết định phạm vi.

- [x] **P0.2 · BUG-003 · 3 giờ** — Xuất theo danh sách cho phép, tạo mẫu rỗng và rà soát thu hồi thông tin thật nếu đã chia sẻ.
  - Phụ thuộc theo lịch đề xuất — P0.1.
  - Tệp — backend/.dockerignore, README.MD, .gitignore.
  - Kiểm thử và nghiệm thu — TC-3 · Kiểm kê bản xuất, không có .env thật, lịch sử Git hay media cá nhân, vẫn khởi động bằng cấu hình demo.

**Rollback** — Giữ nguyên ZIP riêng, ngừng phát hành bản xuất lỗi, không khôi phục thông tin đã thu hồi.

## Phase 1 · Khởi động máy mới

Mục tiêu là khởi động máy mới. Dự kiến 20 giờ, rủi ro cao. Hoàn thành khi từng ca dưới đây đạt và có bằng chứng trong PROGRESS.

- [ ] **P1.1 · BUG-001 · 6 giờ** — Thêm compose.yaml dùng hai build context, cổng nội bộ 3001, kiểm tra health và volume riêng.
  - Phụ thuộc theo lịch đề xuất — P0.2.
  - Tệp — docker-compose.prod.yml, compose.yaml.
  - Kiểm thử và nghiệm thu — TC-1 · Dựng trên máy không có image dự án, vào /health và tải lại trang con.

- [x] **P1.2 · BUG-002 · 12 giờ** — Khôi phục DDL chuẩn đã ẩn dữ liệu vào backend/src/config/baseline.sql, kiểm tra phiên bản trước khi chạy, thêm seed giả riêng.
  - Phụ thuộc theo lịch đề xuất — P1.1.
  - Tệp — README.MD, backend/src/config/migrate.js, backend/server.js, backend/src/config/baseline.sql.
  - Kiểm thử và nghiệm thu — TC-2 · Dựng volume mới rồi restart hai lần, đối chiếu bảng, FK, tài khoản mẫu và dữ liệu giữ nguyên.

- [ ] **P1.3 · BUG-017 · 2 giờ** — Cố định cổng container 3001, cho đổi cổng frontend trên host.
  - Phụ thuộc theo lịch đề xuất — P1.2.
  - Tệp — docker-compose.prod.yml, backend/server.js, frontend/nginx.conf.
  - Kiểm thử và nghiệm thu — TC-17 · Đổi cổng host, kiểm tra API, SSE, uploads, health qua proxy.

**Rollback** — Trở về image đã biết tốt với volume cũ tách biệt. Dừng stack thử và giữ volume để điều tra.

## Phase 2 · Bảo toàn bài nộp và hàng đợi

Mục tiêu là bảo toàn bài nộp và hàng đợi. Dự kiến 21 giờ, rủi ro cao. Hoàn thành khi từng ca dưới đây đạt và có bằng chứng trong PROGRESS.

- [ ] **P2.1 · BUG-004 · 9 giờ** — Lưu audio theo attempt ngay khi dừng, ghi URL sau xác nhận, chờ lưu trước thoát, giữ quy tắc hạn nộp.
  - Phụ thuộc theo lịch đề xuất — P1.3.
  - Tệp — frontend/src/pages/exams/StudentMockExamTakePage.tsx, backend/src/services/exam.service.js.
  - Kiểm thử và nghiệm thu — TC-4 · Ghi 10 giây, thoát và vào lại, nghe đủ. Mô phỏng mạng chậm sát hạn, kiểm tra bản cuối đã xác nhận.

- [x] **P2.2 · BUG-012 · 4 giờ** — Theo dõi câu thay đổi, gửi xóa rõ ràng và kiểm soát thứ tự phản hồi.
  - Phụ thuộc theo lịch đề xuất — P2.1.
  - Tệp — frontend/src/pages/exams/StudentMockExamTakePage.tsx.
  - Kiểm thử và nghiệm thu — TC-12 · Gõ, đợi lưu, xóa, đợi lưu, tải lại. Không xuất hiện nội dung cũ.

- [ ] **P2.3 · BUG-010 · 8 giờ** — Theo dõi chủ xử lý và heartbeat, quét định kỳ, claim nguyên tử, giới hạn retry.
  - Phụ thuộc theo lịch đề xuất — P2.2.
  - Tệp — backend/src/services/aiGrading.service.js, backend/server.js, backend/src/services/exam.service.js, backend/src/config/migrations/<mới>.sql.
  - Kiểm thử và nghiệm thu — TC-10 · Dừng worker phút 1, khởi động lại, tăng đồng hồ qua hạn. Một kết quả duy nhất, job sống không bị nhận lại.

**Rollback** — Dừng nhận việc mới, giữ nháp và hàng đợi, đối soát run trước khi chuyển phiên bản.

## Phase 3 · Đồng bộ API và dữ liệu chấm

Mục tiêu là đồng bộ api và dữ liệu chấm. Dự kiến 23 giờ, rủi ro cao. Hoàn thành khi từng ca dưới đây đạt và có bằng chứng trong PROGRESS.

- [x] **P3.1 · BUG-015 · 4 giờ** — Đối chiếu catalog và FK trước khi sửa. Nếu khác, thống nhất tên đúng và giữ phương án đã được tham chiếu.
  - Phụ thuộc theo lịch đề xuất — P2.3.
  - Tệp — backend/src/services/exam.service.js.
  - Kiểm thử và nghiệm thu — TC-15 · Sửa câu chưa thi và đã thi, đối chiếu đáp án cũ và rollback khi có lỗi.

- [x] **P3.2 · BUG-014 · 2 giờ** — Kiểm tra null, chuỗi rỗng, hữu hạn và khoảng trước chuyển số, giữ 0 thật.
  - Phụ thuộc theo lịch đề xuất — P3.1.
  - Tệp — backend/src/services/examScoring.js, backend/src/services/exam.service.js.
  - Kiểm thử và nghiệm thu — TC-14 · Thử null, thiếu khóa, chuỗi trắng, 0, 10 và ngoài miền. 0 và ba điểm 8 vẫn trả 6.

- [x] **P3.3 · BUG-008 · 5 giờ** — Xác thực đúng tập mã duy nhất, số hữu hạn và miền điểm trước khi lưu. Báo lỗi có thể thử lại.
  - Phụ thuộc theo lịch đề xuất — P3.2.
  - Tệp — backend/src/services/aiGrading.service.js.
  - Kiểm thử và nghiệm thu — TC-8 · Giả lập thiếu, trùng, sai mã, ngoài miền và bài trắng. Chỉ dữ liệu hợp lệ hoặc nhánh trắng có chủ đích được chấm.

- [x] **P3.4 · BUG-005 · 7 giờ** — Dùng null cho chưa chấm, kiểm tra tập câu theo đề và trạng thái xác nhận tại API trước transaction ghi, cho phép 0 chủ động.
  - Phụ thuộc theo lịch đề xuất — P3.3.
  - Tệp — frontend/src/pages/exams/MockExamsPage.tsx, backend/src/services/exam.service.js.
  - Kiểm thử và nghiệm thu — TC-5 · Bỏ trống một tiêu chí, gửi danh sách rỗng, sau đó chấm 0 có chủ đích. Hai ca đầu không đổi trạng thái, ca cuối lưu được khi đủ phần.

- [x] **P3.5 · BUG-006 · 5 giờ** — Ghép tiêu chí theo code với rubric_snapshot, tính lại tại server, phân biệt override và điểm tính tự động.
  - Phụ thuộc theo lịch đề xuất — P3.4.
  - Tệp — backend/src/services/exam.service.js, frontend/src/pages/exams/MockExamsPage.tsx, backend/src/services/aiGrading.service.js.
  - Kiểm thử và nghiệm thu — TC-6 · Lưu, tải lại, sửa TF về 10 với ba mục 0 và kiểm tra kết quả 5 cả API lẫn UI.

**Rollback** — Hoàn nguyên từng commit, giữ snapshot điểm trước sửa, đọc được cả định dạng cũ.

## Phase 4 · Sửa trạng thái UI và hợp đồng API

Mục tiêu là sửa trạng thái ui và hợp đồng api. Dự kiến 18 giờ, rủi ro vừa. Hoàn thành khi từng ca dưới đây đạt và có bằng chứng trong PROGRESS.

- [x] **P4.1 · BUG-013 · 3 giờ** — Bắt lỗi riêng từng file và phục hồi ready hoặc error, giữ kết quả tải trước.
  - Phụ thuộc theo lịch đề xuất — P3.5.
  - Tệp — frontend/src/pages/exams/StudentMockExamTakePage.tsx.
  - Kiểm thử và nghiệm thu — TC-13 · Mock lỗi ở file thứ hai. Nút ghi mở lại, thử lại không làm mất file thứ nhất.

- [x] **P4.2 · BUG-007 · 6 giờ** — Đọc nháp từ ai_result.answers theo questionId, điểm duyệt từ reviewed_result, lần thủ công ghi rõ nguồn và liên kết lần trước.
  - Phụ thuộc theo lịch đề xuất — P4.1.
  - Tệp — backend/src/services/exam.service.js, frontend/src/pages/exams/MockExamsPage.tsx.
  - Kiểm thử và nghiệm thu — TC-7 · AI 6, giáo viên 8, sửa tiếp 7. Mở lịch sử thấy đúng từng nguồn, không gắn điểm người cho AI.

- [x] **P4.3 · BUG-011 · 3 giờ** — Trả trạng thái thiếu dữ liệu theo widget, log mã lỗi đã lọc, thêm retry ở frontend/src/pages/portal/dashboard/AdminDashboard.tsx.
  - Phụ thuộc theo lịch đề xuất — P4.2.
  - Tệp — backend/src/services/dashboard.service.js, frontend/src/pages/portal/dashboard/AdminDashboard.tsx.
  - Kiểm thử và nghiệm thu — TC-11 · Mock thiếu dữ liệu, lỗi và có 2 bài. Hiển thị lần lượt 0, không khả dụng và 2.

- [ ] **P4.4 · BUG-016 · 6 giờ** — Trả 202 cùng runId sau enqueue và truy vấn trạng thái có giới hạn, không tự gửi lại.
  - Phụ thuộc theo lịch đề xuất — P4.3.
  - Tệp — frontend/src/api.ts, backend/src/controllers/exam.controller.js, backend/src/services/aiGrading.service.js, frontend/nginx.conf, frontend/src/pages/exams/MockExamsPage.tsx.
  - Kiểm thử và nghiệm thu — TC-16 · Giả lập hai lượt 100 giây. Kiểm tra nhận mã sớm, không nhân đôi và thấy kết quả cuối.

**Rollback** — Trả UI về bundle tương thích API trước, duy trì đọc hai định dạng trong giai đoạn chuyển.

## Phase 5 · Chốt phạm vi demo và nghiệp vụ

Mục tiêu là chốt phạm vi demo và nghiệp vụ. Dự kiến 9 giờ, rủi ro cao. Hoàn thành khi từng ca dưới đây đạt và có bằng chứng trong PROGRESS.

- [x] **P5.1 · BUG-009 · 6 giờ** — Sau phê duyệt, thêm chế độ demo chỉ Writing, giữ nghe và chấm Nói thủ công, đồng bộ tài liệu.
  - Phụ thuộc theo lịch đề xuất — P4.4.
  - Tệp — backend/src/services/aiGrading.service.js, backend/src/services/exam.service.js, frontend/src/pages/exams/MockExamsPage.tsx, README.MD.
  - Kiểm thử và nghiệm thu — TC-9 · Mock provider ghi loại input. Chế độ khóa luận không gửi audio, giáo viên vẫn chấm đủ ba phần.

- [x] **P5.2 · BUG-009/011 · 3 giờ** — Đối chiếu số liệu trial với mẫu điểm cố định và nhãn ngưỡng.
  - Phụ thuộc theo lịch đề xuất — P5.1.
  - Tệp — backend/src/services/aiGradingTrial.service.js, frontend/src/pages/exams/AiGradingTrialPage.tsx.
  - Kiểm thử và nghiệm thu — QA-08 khớp số cặp và tỉ lệ ở cả hai ngưỡng.

**Rollback** — Tắt cờ thử nghiệm, ngừng gửi ra ngoài khi chưa có đồng ý, giữ kết quả lịch sử.

## Phase 6 · Kiểm soát phiên và đo tải

Mục tiêu là kiểm soát phiên và đo tải. Dự kiến 11 giờ, rủi ro vừa. Hoàn thành khi từng ca dưới đây đạt và có bằng chứng trong PROGRESS.

- [x] **P6.1 · BUG-003 · 4 giờ** — Kiểm tra vòng đời JWT, CORS, log và dữ liệu gửi ngoài với tài khoản giả.
  - Phụ thuộc theo lịch đề xuất — P5.2.
  - Tệp — backend/src/app.js, backend/src/middlewares/auth.middleware.js, frontend/src/api.ts.
  - Kiểm thử và nghiệm thu — QA-01 và QA-11 đạt, log không có dữ liệu riêng.

- [x] **P6.2 · BUG-018 · 5 giờ** — Đếm truy vấn trước, chỉ gom theo khoảng ngày và insert theo lô khi cần.
  - Phụ thuộc theo lịch đề xuất — P6.1.
  - Tệp — backend/src/services/schedule.service.js.
  - Kiểm thử và nghiệm thu — TC-18 · So 10 và 100 buổi cùng phòng và giáo viên, đối chiếu từng xung đột, p95 và rollback.

- [ ] **P6.3 · BUG-020 · 2 giờ** — Đo baseline máy demo rồi chốt p95 và tỉ lệ lỗi cho từng bước.
  - Phụ thuộc theo lịch đề xuất — P6.2.
  - Tệp — k6-benchmark/vstep-workflow.js.
  - Kiểm thử và nghiệm thu — TC-20 · Chạy fixture nhanh và chậm trên hệ cô lập, ca vượt ngưỡng phải báo thất bại.

**Rollback** — Phục hồi cấu hình đã duyệt, dừng tải giả, quay lại truy vấn cũ nếu sai dữ liệu.

## Phase 7 · Chuẩn hóa mã và cấu hình

Mục tiêu là chuẩn hóa mã và cấu hình. Dự kiến 4 giờ, rủi ro thấp. Hoàn thành khi từng ca dưới đây đạt và có bằng chứng trong PROGRESS.

- [x] **P7.1 · BUG-019 · 1 giờ** — Chọn một nguồn cấu hình sau kiểm chứng, lưu model và phiên bản prompt khi demo.
  - Phụ thuộc theo lịch đề xuất — P6.3.
  - Tệp — backend/src/services/aiGrading.service.js, docker-compose.prod.yml.
  - Kiểm thử và nghiệm thu — TC-19 · So sánh config khi thiếu và khi có override, không gọi provider.

- [x] **P7.2 · BUG-006/014 · 3 giờ** — Lập bảng test dùng chung cho công thức FE và BE trước khi tách hàm thuần.
  - Phụ thuộc theo lịch đề xuất — P7.1.
  - Tệp — backend/test/examScoring.test.js, frontend/src/pages/exams/MockExamsPage.tsx.
  - Kiểm thử và nghiệm thu — QA-07 cùng kết quả ở hai phía.

**Rollback** — Hoàn nguyên riêng phần tách hàm, giữ bộ dữ liệu kiểm thử.

## Phase 8 · Kiểm thử hồi quy

Mục tiêu là kiểm thử hồi quy. Dự kiến 12 giờ, rủi ro cao. Hoàn thành khi từng ca dưới đây đạt và có bằng chứng trong PROGRESS.

- [x] **P8.1 · BUG-001–020 · 5 giờ** — Chạy cài đặt sạch, lint, build, unit và integration DB giả.
  - Phụ thuộc theo lịch đề xuất — P7.2.
  - Tệp — backend/test/, frontend/package.json, backend/package.json.
  - Kiểm thử và nghiệm thu — QA-12 đạt và toàn bộ TC liên quan có bằng chứng.

- [ ] **P8.2 · BUG-001–020 · 7 giờ** — Diễn tập bốn vai trò, hai lượt thi và sự cố AI, kiểm tra trên ba kích thước.
  - Phụ thuộc theo lịch đề xuất — P8.1.
  - Tệp — docs/audit/TEST_PLAN.md, docs/audit/PROGRESS.md.
  - Kiểm thử và nghiệm thu — QA-01 đến QA-11 đạt, không còn P0/P1 mở.

**Rollback** — Chặn phát hành, quay lại mốc gần nhất vượt qua bộ kiểm tra, lưu log đã che.

## Phase 9 · Bàn giao Docker và tài liệu

Mục tiêu là bàn giao docker và tài liệu. Dự kiến 7 giờ, rủi ro vừa. Hoàn thành khi từng ca dưới đây đạt và có bằng chứng trong PROGRESS.

- [x] **P9.1 · BUG-001/002/003/017 · 3 giờ** — Viết hướng dẫn biến môi trường, seed giả, chế độ mất mạng và cách khôi phục.
  - Phụ thuộc theo lịch đề xuất — P8.2.
  - Tệp — README.MD, DEPLOYMENT.md, GEMINI_SETUP.md.
  - Kiểm thử và nghiệm thu — Tài liệu khớp tên file, không cần registry riêng hay CI.

- [ ] **P9.2 · BUG-001/002/003/017 · 4 giờ** — Thử trên máy thứ hai, restart và đối soát sau phục hồi bản sao.
  - Phụ thuộc theo lịch đề xuất — P9.1.
  - Tệp — compose.yaml, docs/audit/CHANGELOG.md.
  - Kiểm thử và nghiệm thu — QA-13 đạt hai lần, có biên bản demo.

**Rollback** — Thu hồi gói mới, phục hồi gói demo đã kiểm chứng, bảo toàn hai volume.

### BUG-021 · P7.2 · P2 · OK

npm run lint thoát vì không tìm được cấu hình trên bản gốc. Thêm parser TypeScript, kiểm tra quy tắc Hooks và lỗi JS, giữ giới hạn cảnh báo 0. Chạy lint mới và tsc độc lập. Lint không thay thế kiểm tra type hay a11y. Tham chiếu frontend/package.json L10, frontend/.eslintrc.cjs. Dùng rollback của Phase 7.

### BUG-022 · P6.1 · P1 · OK

Nhánh provider lỗi từng in body và chuyển thông báo tùy ý sang lỗi ứng dụng. Giữ mã trạng thái và thông báo nội bộ. Thử thông báo giả nhạy cảm và 429, không ghi raw body. Cần ID tương quan khi chẩn đoán sâu. Tham chiếu backend/src/services/aiGrading.service.js L65–111, backend/src/app.js L119–131. Dùng rollback của Phase 6.

### BUG-023 · P2.3 · P1 · PARTIAL

Bản đầu commit trước setImmediate, nếu tiến trình ngừng có thể còn pending_ai không có run. Tạo run trong savepoint cùng transaction. Khi lỗi tạo job, giữ bài và chuyển ai_failed. Test kiểm tra có run ngay sau HTTP nộp. Cần diễn tập ngắt tiến trình ở thời điểm commit. Tham chiếu backend/src/services/exam.service.js L1074–1090, backend/src/services/aiGrading.service.js L439–484. Dùng rollback của Phase 2.

### BUG-024 · P2.1 · P1 · OK

Khi attempt_limit=2, lần gửi trùng trả 200 thay vì 409 vì save/submit dùng helper tự tạo lượt. Chỉ start được tạo lượt. Gắn attemptId mới trên UI. Test nộp lặp, lưu muộn, sai lượt đều 409 và còn đúng một lượt. Client cũ phải gọi start trước khi lưu hoặc nộp. Tham chiếu backend/src/services/exam.service.js L869–907,953–958, frontend/src/pages/exams/StudentMockExamTakePage.tsx L432–433,675–791. Dùng rollback của Phase 2.

### BUG-025 · P2.1 · P2 · PARTIAL

Effect ban đầu không kiểm tra started khi section đầu là Speaking. Thêm điều kiện bắt đầu trước khi chạy bộ đếm. Kiểm tra với fixture Audio rút gọn và microphone giả. Cần kiểm thử thêm quyền mic trên thiết bị thật. Tham chiếu frontend/src/pages/exams/StudentMockExamTakePage.tsx L526–567. Dùng rollback của Phase 2.

Năm phát hiện bổ sung được gộp vào task liên quan, giữ 28 task và ước tính ban đầu để đối chiếu. Xem FINAL_REPORT cho kết quả mới.


## BUG-026 · Đồng hồ thi thử · 12/12/2026

P2.4 sau P2.1 · [x] Thêm cột nullable → tính giờ tại API dưới khóa phiếu thi → cập nhật giao diện → kiểm thử tải lại và chuyển sớm. Nghiệm thu khi cùng lượt vẫn giảm giờ và không quay lại Listening sau chuyển một chiều. Rollback cả giao diện và API về bản trước trong thời gian không có lượt đang thi, giữ cột mới và dữ liệu.


## BUG-027 · Tiếp tục bài thi · 12/12/2026

[x] Sau BUG-026, tự mở lượt đang làm, phục hồi Part và cuộn theo ID lượt thi, thử lại khi mất kết nối. Rollback bằng frontend TimerFix, không thay đổi DB.
