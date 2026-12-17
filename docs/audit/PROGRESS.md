# Kết quả sau hồi quy · 12/12/2026

Bảng này thay thế trạng thái tạm thời ghi lúc thực hiện từng phase bên dưới. OK áp dụng trong phạm vi test ghi rõ. PARTIAL còn ca chưa xác minh. BLOCKED chưa đáp ứng điều kiện môi trường.

| Mã | Task | Kết quả | Bằng chứng và giới hạn |
|---|---|---|---|
| BUG-001 | P1.1 | BLOCKED | Đã có Compose, chưa thể build và chạy container trong môi trường hiện tại. |
| BUG-002 | P1.2 | OK | 42 bảng nền lấy từ DDL lịch sử, 11 migration kể cả worker. Đã chạy hai vòng trên PostgreSQL 17.12, giữ 4 user. |
| BUG-003 | P0.2 | OK | Kiểm kê bản xuất, không kèm .env thật, Git, dữ liệu k6, media hoặc DB. Không thử thông tin xác thực cũ. |
| BUG-004 | P2.1 | PARTIAL | Đã xác minh tải trước nộp bằng mic giả, API phục vụ lại WAV và hash sau phục hồi. Chưa mô phỏng đầy đủ biên hết giờ và thoát khi mạng rất chậm. |
| BUG-005 | P3.4 | OK | Chromium chặn duyệt trống 23 ô. API từ chối danh sách rỗng, từ chối staff và từ chối công bố khi chưa duyệt. 0 chủ động qua unit. |
| BUG-006 | P3.5 | OK | Unit tính 5 với TF 10 và các mục khác 0, mở lại giữ trọng số. API sửa T2 và tính lại overall 7 → 6,5. |
| BUG-007 | P4.2 | OK | Sau lưu và mở lại, cột AI 6, ô giáo viên 8. Lịch sử JSON giữ hai nguồn. |
| BUG-008 | P3.3 | OK | Provider giả trả danh sách rỗng dẫn tới failed và ai_failed. Giáo viên vẫn chấm được. |
| BUG-009 | P5.1 | OK | Hai yêu cầu text cho hai bài Viết trong mỗi lần chấm mẫu. Không gửi audio, vẫn chấm đủ ba phần Nói. Không khóa chuyển sang pending_manual. |
| BUG-010 | P2.3 | PARTIAL | Hai lệnh phục hồi đồng thời trên job processing chỉ sinh một lượt chấm. Chưa thử kill worker giữa lần gọi thật hoặc ngắt riêng kết nối PG. |
| BUG-011 | P4.3 | OK | Lỗi query giả cho null, khôi phục query trả 0. Có nút thử lại. |
| BUG-012 | P2.2 | OK | Browser gõ, chờ lưu, xóa, nhận HTTP 200 và mở lại xác nhận trống. |
| BUG-013 | P4.1 | OK | Browser dùng mic ảo, giả lập HTTP 503 khi tải, nút thử lại lưu URL thành công. |
| BUG-014 | P3.2 | OK | Null, chuỗi rỗng, vô hạn, sai miền và 0 đúng kỳ vọng. |
| BUG-015 | P3.1 | OK | PostgreSQL giữ phương án được chọn, bỏ phương án chưa dùng và rollback fixture. |
| BUG-016 | P4.4 | PARTIAL | API chấm lại trả 202 và runId. Có polling giới hạn. Chưa chạy hai lượt 100 giây qua Nginx. |
| BUG-017 | P1.3 | BLOCKED | Đã đồng bộ 3001 ở Compose local, prod và Nginx. Cần thử SSE, HTTP và media qua proxy container. |
| BUG-018 | P6.2 | OK | Đo 20 mẫu ở 10 và 100 buổi, kiểm tra thêm insert 2 buổi, xung đột lớp và giáo viên, biên liền giờ trên PostgreSQL. |
| BUG-019 | P7.1 | OK | Compose để trống khi không override, backend có một nguồn mặc định. Chưa xác nhận model thật. |
| BUG-020 | P6.3 | BLOCKED | Đã thêm ngưỡng có thể cấu hình, thiếu k6 và SLA máy demo. |
| BUG-021 | P7.2 | OK | Thiếu cấu hình ESLint frontend. Thêm parser TypeScript, kiểm tra quy tắc Hooks và lỗi JS, giữ giới hạn cảnh báo 0. Chạy lint mới và tsc độc lập. |
| BUG-022 | P6.1 | OK | Log Gemini chứa phản hồi thô. Giữ mã trạng thái và thông báo nội bộ. Thử thông báo giả nhạy cảm và 429, không ghi raw body. |
| BUG-023 | P2.3 | PARTIAL | Khoảng trống giữa commit nộp và tạo job. Tạo run trong savepoint cùng transaction. Khi lỗi tạo job, giữ bài và chuyển ai_failed. Test kiểm tra có run ngay sau HTTP nộp. |
| BUG-024 | P2.1 | OK | Nộp lặp tiêu tốn lượt thi kế tiếp. Chỉ start được tạo lượt. Gắn attemptId mới trên UI. Test nộp lặp, lưu muộn, sai lượt đều 409 và còn đúng một lượt. |
| BUG-025 | P2.1 | PARTIAL | Đề mở bằng Speaking có thể kích hoạt ghi trước khi bắt đầu. Thêm điều kiện bắt đầu trước khi chạy bộ đếm. Kiểm tra với fixture Audio rút gọn và microphone giả. |

---

# Theo dõi · 12/12/2026

## Đánh giá

- [x] Đợt 1 · Kiểm kê 265 tệp ngoài .git trước báo cáo, đối chiếu tài liệu và khóa luận theo chủ đề.
- [x] Đợt 2 · Lập chỉ mục 165 tệp mã/SQL/CSS và 132 khai báo API trực tiếp, đọc sâu các luồng ưu tiên.
- [x] Đợt 3 · Kiểm tra cú pháp, test Node, thử hàm điểm, thử build và lint.
- [x] Đợt 4 · Phân loại bằng chứng, lập kế hoạch, ca kiểm thử và tiêu chí nghiệm thu.
- [x] Đã cài sạch npm ci, lint và build FE.
- [ ] BLOCKED · Docker, máy thứ hai, k6 và provider thật. PostgreSQL và Chromium đã chạy theo FINAL_REPORT.
- [x] Đã phê duyệt kế hoạch. Giữ luồng gốc, cấu hình riêng cho demo Writing.

## Triển khai sau phê duyệt · 20/28

- [x] P0.1 · Đối chiếu hash, chụp cấu hình đã che, xác nhận phiên bản DDL và phạm vi Speaking với nhóm (2 giờ)
- [x] P0.2 · BUG-003 Gói bàn giao kèm cấu hình riêng và media (3 giờ)
- [ ] P1.1 · BUG-001 Thiếu điểm khởi chạy mặc định (6 giờ)
- [x] P1.2 · BUG-002 Thiếu schema nền trên volume mới (12 giờ)
- [ ] P1.3 · BUG-017 Cổng upstream cố định (2 giờ)
- [ ] P2.1 · BUG-004 Thoát bài báo đã lưu dù âm thanh còn ở trình duyệt (9 giờ)
- [x] P2.2 · BUG-012 Xóa hết văn bản không cập nhật nháp (4 giờ)
- [ ] P2.3 · BUG-010 Restart sớm có thể giữ bài ở processing (8 giờ)
- [x] P3.1 · BUG-015 Tên cột tham chiếu phương án khác nhau (4 giờ)
- [x] P3.2 · BUG-014 Overall nhận null như điểm 0 (2 giờ)
- [x] P3.3 · BUG-008 Phản hồi thiếu tiêu chí vẫn sinh điểm (5 giờ)
- [x] P3.4 · BUG-005 Có thể duyệt khi chưa nhập điểm (7 giờ)
- [x] P3.5 · BUG-006 Mất trọng số khi giáo viên sửa lại (5 giờ)
- [x] P4.1 · BUG-013 Tải thất bại vẫn hiện đang upload (3 giờ)
- [x] P4.2 · BUG-007 Cột điểm AI có thể hiển thị điểm giáo viên (6 giờ)
- [x] P4.3 · BUG-011 Lỗi truy vấn trông như không có bài chờ (3 giờ)
- [ ] P4.4 · BUG-016 Chờ chấm lại có thể vượt hạn HTTP (6 giờ)
- [x] P5.1 · BUG-009 Luồng thật gửi cả Speaking cho AI (6 giờ)
- [x] P5.2 · Đối chiếu số liệu trial với mẫu điểm cố định và nhãn ngưỡng (3 giờ)
- [x] P6.1 · Kiểm tra vòng đời JWT, CORS, log và dữ liệu gửi ngoài với tài khoản giả (4 giờ)
- [x] P6.2 · BUG-018 Số truy vấn tăng theo số buổi (5 giờ)
- [ ] P6.3 · BUG-020 Bổ sung ngưỡng đánh giá k6 (2 giờ)
- [x] P7.1 · BUG-019 Model mặc định khác giữa hai cách chạy (1 giờ)
- [x] P7.2 · Lập bảng test dùng chung cho công thức FE và BE trước khi tách hàm thuần (3 giờ)
- [x] P8.1 · Chạy cài đặt sạch, lint, build, unit và integration DB giả (5 giờ)
- [ ] P8.2 · Diễn tập bốn vai trò, hai lượt thi và sự cố AI, kiểm tra trên ba kích thước (7 giờ)
- [x] P9.1 · Viết hướng dẫn biến môi trường, seed giả, chế độ mất mạng và cách khôi phục (3 giờ)
- [ ] P9.2 · Thử trên máy thứ hai, restart và đối soát sau phục hồi bản sao (4 giờ)

Khi hoàn tất task, thêm ngày, người xác minh, mã phiên bản, ca đã chạy, kết quả và bằng chứng đã che vào CHANGELOG. Không đánh dấu đạt chỉ dựa vào phân tích tĩnh.

## Phase 0 · 12/12/2026

- **P0.1** OK · SHA-256 khớp, DDL từ 90729b3. Chế độ AI_WRITING_ONLY cho demo, không đổi mặc định ngoài demo.
- **P0.2** OK · Danh sách tệp bàn giao loại .env, uploads, .git và artifact build. Thêm frontend/.dockerignore.

## Phase 1 · 12/12/2026

- **P1.1** BLOCKED Docker · compose.yaml đã thêm build, health và volume. Chưa chạy daemon.
- **P1.2** OK · backend/src/config/baseline.sql, demo.js, backend/server.js. DDL PostgreSQL 17.12 trống + 10 migration và khởi động lại thành công, 4 user giả.
- **P1.3** BLOCKED Docker · compose.yaml cố định backend:3001 và chỉ thay cổng host. Đợi kiểm chứng proxy trong container.

## Phase 2 · 12/12/2026

- **P2.1** PARTIAL · StudentMockExamTakePage.tsx và exam.service.js lưu audio sau khi dừng, xác minh URL, chờ khi thoát. Build đạt, cần thử mic và hạn nộp.
- **P2.2** PARTIAL · StudentMockExamTakePage.tsx gửi cả văn bản rỗng, tuần tự hóa request. Đợi thử reload.
- **P2.3** PARTIAL · aiGrading.service.js, server.js, 20261212_worker.sql dùng khóa phiên PostgreSQL thay heartbeat. Quét mỗi phút, giới hạn ba lượt, migration đạt. Cần thử ngắt tiến trình.

## Phase 3 · 12/12/2026

- **P3.1** OK · exam.service.js. DDL và PostgreSQL xác nhận FK selected_option_id. Đã sửa tham chiếu kiểm tra xóa.
- **P3.2** OK · examScoring.js và review.test.js. Đã thử null, thiếu, chuỗi, số ngoài miền và 0.
- **P3.3** OK · aiGrading.service.js, gradingValidation.js, review.test.js. Thiếu, trùng, sai điểm trả lỗi 502.
- **P3.4** PARTIAL · exam.service.js, MockExamsPage.tsx, gradingValidation.js. Chặn duyệt thiếu tại cả hai đầu. Unit đạt, cần E2E.
- **P3.5** PARTIAL · Cùng tệp P3.4. Khôi phục trọng số từ snapshot, ghi nhận override rõ ràng. Unit đạt và build FE đạt.

## Phase 4 · 12/12/2026

- **P4.1** PARTIAL · StudentMockExamTakePage.tsx giữ blob và URL để thử lại, trạng thái lỗi từng file. Cần thử mạng yếu.
- **P4.2** PARTIAL · MockExamsPage.tsx lấy điểm AI từ ai_result và hiển thị từng lần duyệt. Cần kiểm tra dữ liệu cũ.
- **P4.3** PARTIAL · dashboard.service.js, AdminDashboard.tsx, TeacherDashboard.tsx dùng null khi không đếm được. Đã build.
- **P4.4** PARTIAL · exam.controller.js và MockExamsPage.tsx nhận 202 và cập nhật trạng thái tối đa 120 lượt. Đợi mô phỏng provider chậm.

## Phase 5 · 12/12/2026

- **P5.1** PARTIAL · compose.yaml, aiGrading.service.js, exam.service.js, MockExamsPage.tsx. Local chỉ gửi Writing, không có key thì chuyển chấm tay. Cần thử provider giả.
- **P5.2** OK · compareScores.js, aiGradingTrial.service.js và review.test.js xác nhận n=3, MAE 1, ngưỡng 0,5 đạt 33,3%, ngưỡng 1 đạt 66,7%. AiGradingTrialPage.tsx đã có nhãn ngưỡng.

## Phase 6 · 12/12/2026

- **P6.1** PARTIAL · aiGrading.service.js bỏ log nội dung lỗi Gemini và không trả văn bản thô từ provider (BUG-022). Cần thử JWT, CORS với phiên giả.
- **P6.2** PARTIAL · schedule.service.js gom truy vấn preview và insert bằng jsonb_to_recordset. PostgreSQL 17.12, 20 mẫu sau khởi động, bỏ bước xây mẫu lịch, bảng trống. p95 10/100 buổi từ 6,50/48,15 ms còn 1,64/2,09 ms. Cần so xung đột với dữ liệu.
- **P6.3** BLOCKED k6 · k6-benchmark/vstep-workflow.js có ngưỡng thử nghiệm điều chỉnh được P95_MS, MAX_ERROR_RATE và MIN_COMPLETION_RATE. Chưa chốt SLA.

## Phase 7 · 12/12/2026

- **P7.1** OK · docker-compose.prod.yml dùng mặc định model từ aiGrading.service.js khi không có override. Chưa gọi dịch vụ thật.
- **P7.2** OK · reviewPreview.ts, MockExamsPage.tsx, frontend/test/scoring.test.cjs và package.json. 4 ca FE/BE đạt. Tạo .eslintrc.cjs (BUG-021), bỏ hai chỉ thị thừa ở registration.service.js, homework/mappers.js.

## Phase 8 · 12/12/2026

- **P8.1** OK · backend/qa/regression.js, backend/test/review.test.js và frontend/test/scoring.test.cjs. Node 20.20.2, npm ci, lint, build FE, 9 mục BE, 4 FE và integration PostgreSQL 17.12 đạt. BUG-024 nộp lặp đã tái hiện và sửa.
- **P8.2** PARTIAL · backend/qa/browser.py chạy Chromium bốn vai trò và 3 độ rộng, giáo viên duyệt 23 tiêu chí, công bố, học viên xem điểm, phục hồi nháp và thử lại audio. Còn thiếu QA với dịch vụ thật, toàn bộ module phụ và Docker.

## Phase 9 · 12/12/2026

- **P9.1** OK · README.MD, GEMINI_SETUP.md, DEPLOYMENT.md và backend/qa/README.md đã có lệnh chạy, tài khoản, cấu hình, chấm tay, rollback và QA.
- **P9.2** BLOCKED Docker và máy thứ hai · Đã thử restart API/DB và khôi phục lạnh sang bản sao PG 17.12 khác, điểm 7,50 và SHA-256 audio 1.644 byte khớp. Chưa thử Docker volume.


## BUG-026 · Đồng hồ thi thử · 12/12/2026

[x] Build frontend, lint hai phía, 12 bài kiểm thử Node backend và 4 frontend đạt. PostgreSQL riêng và Chromium đạt. [ ] Kiểm tra Docker Desktop trên máy demo.


## BUG-027 · Tiếp tục bài thi · 12/12/2026

[x] Build, lint hai phía, 12 kiểm thử backend, 4 frontend, QA PostgreSQL và Chromium đạt. Chưa chạy Docker.
