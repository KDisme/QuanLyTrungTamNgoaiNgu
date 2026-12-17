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

# Danh sách phát hiện · 12/12/2026

Dòng tính từ 1 ở bản ZIP gốc. CONFIRMED xác nhận hành vi trong mã hoặc gói phát hành, không mặc định đã chạy UI. POTENTIAL cần môi trường hoặc schema để xác nhận tác động. BLOCKED ghi tại AUDIT_COVERAGE, không cộng vào lỗi. P0 trước bàn giao, P1 trước demo luồng chính, P2 trước nghiệm thu, P3 chuẩn hóa. Ước lượng gồm kiểm tra cục bộ. Tệp dự kiến gồm cả nơi cần đối chiếu, không sửa migration đã áp dụng.

## BUG-001 · Thiếu điểm khởi chạy mặc định

- **P1.1** BLOCKED Docker · compose.yaml đã thêm build, health và volume. Chưa chạy daemon.

- **Mã lỗi** — BUG-001
- **Tên lỗi** — Thiếu điểm khởi chạy mặc định
- **Module** — Docker local
- **Mức độ nghiêm trọng** — CRITICAL
- **Mức độ ưu tiên** — P0
- **Đường dẫn file** — docker-compose.prod.yml
- **Dòng code liên quan** — docker-compose.prod.yml L1–63
- **Mô tả vấn đề** — Thiếu điểm khởi chạy mặc định khi chạy docker compose up --build từ gốc zip sạch
- **Bằng chứng** — Chỉ có file prod dùng BACKEND_IMAGE và FRONTEND_IMAGE, không có build hay file Compose mặc định
- **Nguyên nhân gốc rễ** — Gói phát hành phụ thuộc image bên ngoài
- **Điều kiện xảy ra lỗi** — Chạy docker compose up --build từ gốc ZIP sạch
- **Kết quả mong đợi** — Một lệnh dựng cả hai image từ mã nguồn
- **Kết quả thực tế** — Chỉ có file prod dùng BACKEND_IMAGE và FRONTEND_IMAGE, không có build hay file Compose mặc định
- **Ảnh hưởng đến hệ thống** — Không thể demo theo cách yêu cầu
- **Phương án chỉnh sửa** — Thêm compose.yaml dùng hai build context, cổng nội bộ 3001, kiểm tra health và volume riêng
- **Các file dự kiến cần thay đổi** — docker-compose.prod.yml, compose.yaml
- **Rủi ro khi chỉnh sửa** — Trùng tên container hoặc cổng
- **Cách kiểm thử sau khi sửa** — TC-1 · Dựng trên máy không có image dự án, vào /health và tải lại trang con
- **Thời gian dự kiến** — 6 giờ
- **Trạng thái xác minh** — CONFIRMED · phân tích tĩnh

## BUG-002 · Thiếu schema nền trên volume mới

- **P1.2** OK · backend/src/config/baseline.sql, demo.js, backend/server.js. DDL PostgreSQL 17.12 trống + 10 migration và khởi động lại thành công, 4 user giả.

- **Mã lỗi** — BUG-002
- **Tên lỗi** — Thiếu schema nền trên volume mới
- **Module** — PostgreSQL
- **Mức độ nghiêm trọng** — CRITICAL
- **Mức độ ưu tiên** — P0
- **Đường dẫn file** — README.MD, backend/src/config/migrate.js, backend/server.js
- **Dòng code liên quan** — README.MD L61,213 · backend/src/config/migrate.js L7–10,199–213 · backend/server.js L28–39
- **Mô tả vấn đề** — Thiếu schema nền trên volume mới khi postgresql trống
- **Bằng chứng** — README yêu cầu db0709.sql nhưng ZIP thiếu. DDL đầu tham chiếu tenants và classes trước vòng SQL, server thoát khi migrate lỗi
- **Nguyên nhân gốc rễ** — Chỉ đóng gói migration bổ sung
- **Điều kiện xảy ra lỗi** — PostgreSQL trống
- **Kết quả mong đợi** — Khởi tạo đủ FK trước khi API listen
- **Kết quả thực tế** — DDL đầu tham chiếu tenants và classes trước vòng SQL, server thoát khi migrate lỗi
- **Ảnh hưởng đến hệ thống** — Backend không lên và frontend chờ health
- **Phương án chỉnh sửa** — Khôi phục DDL chuẩn đã ẩn dữ liệu vào backend/src/config/baseline.sql, kiểm tra phiên bản trước khi chạy, thêm seed giả riêng
- **Các file dự kiến cần thay đổi** — README.MD, backend/src/config/migrate.js, backend/server.js, backend/src/config/baseline.sql
- **Rủi ro khi chỉnh sửa** — Sai phiên bản schema có thể làm hỏng nâng cấp
- **Cách kiểm thử sau khi sửa** — TC-2 · Dựng volume mới rồi restart hai lần, đối chiếu bảng, FK, tài khoản mẫu và dữ liệu giữ nguyên
- **Thời gian dự kiến** — 12 giờ
- **Trạng thái xác minh** — CONFIRMED · phân tích tĩnh

## BUG-003 · Gói bàn giao kèm cấu hình riêng và media

- **P0.2** OK · Danh sách tệp bàn giao loại .env, uploads, .git và artifact build. Thêm frontend/.dockerignore.

- **Mã lỗi** — BUG-003
- **Tên lỗi** — Gói bàn giao kèm cấu hình riêng và media
- **Module** — Đóng gói
- **Mức độ nghiêm trọng** — HIGH
- **Mức độ ưu tiên** — P0
- **Đường dẫn file** — backend/.env, frontend/.env, backend/.dockerignore, backend/uploads/
- **Dòng code liên quan** — backend/.env L1–30 · frontend/.env L1 · backend/.dockerignore L1–10 · backend/uploads/ Lkiểm kê ZIP
- **Mô tả vấn đề** — Gói bàn giao kèm cấu hình riêng và media khi chia sẻ nguyên zip
- **Bằng chứng** — Có hai file môi trường, 52 tệp media và .git. Dockerignore chỉ áp dụng khi build
- **Nguyên nhân gốc rễ** — Phạm vi xuất ZIP rộng hơn build context
- **Điều kiện xảy ra lỗi** — Chia sẻ nguyên ZIP
- **Kết quả mong đợi** — Chỉ có mẫu cấu hình và dữ liệu giả
- **Kết quả thực tế** — Dockerignore chỉ áp dụng khi build
- **Ảnh hưởng đến hệ thống** — Nguy cơ phát tán dữ liệu ngoài ý muốn. Chưa kiểm tra hiệu lực thông tin cấu hình hoặc danh tính
- **Phương án chỉnh sửa** — Xuất theo danh sách cho phép, tạo mẫu rỗng và rà soát thu hồi thông tin thật nếu đã chia sẻ
- **Các file dự kiến cần thay đổi** — backend/.dockerignore, README.MD, .gitignore
- **Rủi ro khi chỉnh sửa** — Loại nhầm tài nguyên mẫu
- **Cách kiểm thử sau khi sửa** — TC-3 · Kiểm kê bản xuất, không có .env thật, lịch sử Git hay media cá nhân, vẫn khởi động bằng cấu hình demo
- **Thời gian dự kiến** — 3 giờ
- **Trạng thái xác minh** — CONFIRMED · phân tích tĩnh

## BUG-004 · Thoát bài báo đã lưu dù âm thanh còn ở trình duyệt

- **P2.1** PARTIAL · StudentMockExamTakePage.tsx và exam.service.js lưu audio sau khi dừng, xác minh URL, chờ khi thoát. Build đạt, cần thử mic và hạn nộp.

- **Mã lỗi** — BUG-004
- **Tên lỗi** — Thoát bài báo đã lưu dù âm thanh còn ở trình duyệt
- **Module** — Thi Speaking
- **Mức độ nghiêm trọng** — HIGH
- **Mức độ ưu tiên** — P1
- **Đường dẫn file** — frontend/src/pages/exams/StudentMockExamTakePage.tsx, backend/src/services/exam.service.js
- **Dòng code liên quan** — frontend/src/pages/exams/StudentMockExamTakePage.tsx L653–704,1059 · backend/src/services/exam.service.js L1008–1015
- **Mô tả vấn đề** — Thoát bài báo đã lưu dù âm thanh còn ở trình duyệt khi ghi âm xong rồi thoát trước nộp hoặc tải lên đến sau hạn
- **Bằng chứng** — Autosave chỉ lấy đáp án chọn và văn bản. Blob được gửi trong buildPayload khi nộp. Server bỏ đáp án đến muộn
- **Nguyên nhân gốc rễ** — Thiếu lưu nháp âm thanh và xác nhận bền vững khi thoát
- **Điều kiện xảy ra lỗi** — Ghi âm xong rồi thoát trước nộp hoặc tải lên đến sau hạn
- **Kết quả mong đợi** — Nghe lại đúng bản đã lưu hoặc nhận cảnh báo chưa lưu
- **Kết quả thực tế** — Server bỏ đáp án đến muộn
- **Ảnh hưởng đến hệ thống** — Có thể mất phần Nói trước lúc chấm
- **Phương án chỉnh sửa** — Lưu audio theo attempt ngay khi dừng, ghi URL sau xác nhận, chờ lưu trước thoát, giữ quy tắc hạn nộp
- **Các file dự kiến cần thay đổi** — frontend/src/pages/exams/StudentMockExamTakePage.tsx, backend/src/services/exam.service.js
- **Rủi ro khi chỉnh sửa** — Tải trùng hoặc gắn nhầm part
- **Cách kiểm thử sau khi sửa** — TC-4 · Ghi 10 giây, thoát và vào lại, nghe đủ. Mô phỏng mạng chậm sát hạn, kiểm tra bản cuối đã xác nhận
- **Thời gian dự kiến** — 9 giờ
- **Trạng thái xác minh** — CONFIRMED · phân tích tĩnh

## BUG-005 · Có thể duyệt khi chưa nhập điểm

- **P3.4** PARTIAL · exam.service.js, MockExamsPage.tsx, gradingValidation.js. Chặn duyệt thiếu tại cả hai đầu. Unit đạt, cần E2E.

- **Mã lỗi** — BUG-005
- **Tên lỗi** — Có thể duyệt khi chưa nhập điểm
- **Module** — Duyệt điểm
- **Mức độ nghiêm trọng** — HIGH
- **Mức độ ưu tiên** — P1
- **Đường dẫn file** — frontend/src/pages/exams/MockExamsPage.tsx, backend/src/services/exam.service.js
- **Dòng code liên quan** — frontend/src/pages/exams/MockExamsPage.tsx L277–285,335–351,362–365 · backend/src/services/exam.service.js L1114–1147,1193–1214,1275–1285,1336–1340
- **Mô tả vấn đề** — Có thể duyệt khi chưa nhập điểm khi mở bài ai đã chấm rồi bấm lưu khi tiêu chí giáo viên còn trống
- **Bằng chứng** — Điểm khởi tạo 0, tiêu chí null, nút chỉ kiểm tra saving. Server đổi thiếu thành 0 và chuyển reviewed
- **Nguyên nhân gốc rễ** — Không phân biệt chưa chấm và cho 0
- **Điều kiện xảy ra lỗi** — Mở bài AI đã chấm rồi bấm Lưu khi tiêu chí giáo viên còn trống
- **Kết quả mong đợi** — Chỉ duyệt khi đã xác nhận đủ phần bắt buộc hoặc ghi rõ lý do ngoại lệ
- **Kết quả thực tế** — Server đổi thiếu thành 0 và chuyển reviewed
- **Ảnh hưởng đến hệ thống** — Có thể công bố điểm 0 ngoài ý muốn
- **Phương án chỉnh sửa** — Dùng null cho chưa chấm, kiểm tra tập câu theo đề và trạng thái xác nhận tại API trước transaction ghi, cho phép 0 chủ động
- **Các file dự kiến cần thay đổi** — frontend/src/pages/exams/MockExamsPage.tsx, backend/src/services/exam.service.js
- **Rủi ro khi chỉnh sửa** — Cản trở chấm thủ công nếu áp sai điều kiện
- **Cách kiểm thử sau khi sửa** — TC-5 · Bỏ trống một tiêu chí, gửi danh sách rỗng, sau đó chấm 0 có chủ đích. Hai ca đầu không đổi trạng thái, ca cuối lưu được khi đủ phần
- **Thời gian dự kiến** — 7 giờ
- **Trạng thái xác minh** — CONFIRMED · phân tích tĩnh

## BUG-006 · Mất trọng số khi giáo viên sửa lại

- **P3.5** PARTIAL · Cùng tệp P3.4. Khôi phục trọng số từ snapshot, ghi nhận override rõ ràng. Unit đạt và build FE đạt.

- **Mã lỗi** — BUG-006
- **Tên lỗi** — Mất trọng số khi giáo viên sửa lại
- **Module** — Duyệt điểm
- **Mức độ nghiêm trọng** — HIGH
- **Mức độ ưu tiên** — P1
- **Đường dẫn file** — backend/src/services/exam.service.js, frontend/src/pages/exams/MockExamsPage.tsx, backend/src/services/aiGrading.service.js
- **Dòng code liên quan** — backend/src/services/exam.service.js L1141–1158 · frontend/src/pages/exams/MockExamsPage.tsx L272–276,411–416 · backend/src/services/aiGrading.service.js L20–25
- **Mô tả vấn đề** — Mất trọng số khi giáo viên sửa lại khi duyệt rồi mở lại và thay một tiêu chí writing
- **Bằng chứng** — Mapper lưu code, label, score, feedback nhưng bỏ weight. UI ưu tiên metadata đã lưu, thiếu weight thì lấy 1/n
- **Nguyên nhân gốc rễ** — Không lấy lại trọng số từ rubric của lần chấm
- **Điều kiện xảy ra lỗi** — Duyệt rồi mở lại và thay một tiêu chí Writing
- **Kết quả mong đợi** — Cùng bộ tiêu chí luôn cho cùng điểm
- **Kết quả thực tế** — UI ưu tiên metadata đã lưu, thiếu weight thì lấy 1/n
- **Ảnh hưởng đến hệ thống** — TF 10 và ba mục 0 tương ứng 5 theo cấu hình, chia đều cho 2,5
- **Phương án chỉnh sửa** — Ghép tiêu chí theo code với rubric_snapshot, tính lại tại server, phân biệt override và điểm tính tự động
- **Các file dự kiến cần thay đổi** — backend/src/services/exam.service.js, frontend/src/pages/exams/MockExamsPage.tsx, backend/src/services/aiGrading.service.js
- **Rủi ro khi chỉnh sửa** — Không được tính lại điểm lịch sử âm thầm
- **Cách kiểm thử sau khi sửa** — TC-6 · Lưu, tải lại, sửa TF về 10 với ba mục 0 và kiểm tra kết quả 5 cả API lẫn UI
- **Thời gian dự kiến** — 5 giờ
- **Trạng thái xác minh** — CONFIRMED · phân tích tĩnh

## BUG-007 · Cột điểm AI có thể hiển thị điểm giáo viên

- **P4.2** PARTIAL · MockExamsPage.tsx lấy điểm AI từ ai_result và hiển thị từng lần duyệt. Cần kiểm tra dữ liệu cũ.

- **Mã lỗi** — BUG-007
- **Tên lỗi** — Cột điểm AI có thể hiển thị điểm giáo viên
- **Module** — Lịch sử chấm
- **Mức độ nghiêm trọng** — HIGH
- **Mức độ ưu tiên** — P1
- **Đường dẫn file** — backend/src/services/exam.service.js, frontend/src/pages/exams/MockExamsPage.tsx, backend/src/config/migrations/20260906_ai_vstep_grading.sql
- **Dòng code liên quan** — backend/src/services/exam.service.js L636–649,1240–1268 · frontend/src/pages/exams/MockExamsPage.tsx L257,373,404–410 · backend/src/config/migrations/20260906_ai_vstep_grading.sql L47–65
- **Mô tả vấn đề** — Cột điểm AI có thể hiển thị điểm giáo viên khi duyệt lần đầu với điểm khác ai rồi mở lại
- **Bằng chứng** — Upsert theo run và answer thay source và criteria_scores. UI đọc cùng hàng làm điểm AI. ai_result vẫn có bản nháp
- **Nguyên nhân gốc rễ** — Dùng chung bản ghi chi tiết cho hai nguồn
- **Điều kiện xảy ra lỗi** — Duyệt lần đầu với điểm khác AI rồi mở lại
- **Kết quả mong đợi** — Điểm AI và điểm duyệt tách rõ, tra được phiên bản
- **Kết quả thực tế** — ai_result vẫn có bản nháp
- **Ảnh hưởng đến hệ thống** — Sai diễn giải mức đồng thuận trước hội đồng
- **Phương án chỉnh sửa** — Đọc nháp từ ai_result.answers theo questionId, điểm duyệt từ reviewed_result, lần thủ công ghi rõ nguồn và liên kết lần trước
- **Các file dự kiến cần thay đổi** — backend/src/services/exam.service.js, frontend/src/pages/exams/MockExamsPage.tsx
- **Rủi ro khi chỉnh sửa** — Lần chấm cũ có thể thiếu snapshot
- **Cách kiểm thử sau khi sửa** — TC-7 · AI 6, giáo viên 8, sửa tiếp 7. Mở lịch sử thấy đúng từng nguồn, không gắn điểm người cho AI
- **Thời gian dự kiến** — 6 giờ
- **Trạng thái xác minh** — CONFIRMED · phân tích tĩnh

## BUG-008 · Phản hồi thiếu tiêu chí vẫn sinh điểm

- **P3.3** OK · aiGrading.service.js, gradingValidation.js, review.test.js. Thiếu, trùng, sai điểm trả lỗi 502.

- **Mã lỗi** — BUG-008
- **Tên lỗi** — Phản hồi thiếu tiêu chí vẫn sinh điểm
- **Module** — AI Writing
- **Mức độ nghiêm trọng** — HIGH
- **Mức độ ưu tiên** — P1
- **Đường dẫn file** — backend/src/services/aiGrading.service.js
- **Dòng code liên quan** — backend/src/services/aiGrading.service.js L178–224,302–311,532–557
- **Mô tả vấn đề** — Phản hồi thiếu tiêu chí vẫn sinh điểm khi json hợp lệ nhưng danh sách rỗng hoặc thiếu mã
- **Bằng chứng** — Schema không bắt buộc đủ mã. Thử hàm gốc với [] trả 0, chỉ TF 10 trả 5
- **Nguyên nhân gốc rễ** — Mã thiếu bị thay bằng 0
- **Điều kiện xảy ra lỗi** — JSON hợp lệ nhưng danh sách rỗng hoặc thiếu mã
- **Kết quả mong đợi** — Tách phản hồi lỗi khỏi bài bỏ trắng hợp lệ
- **Kết quả thực tế** — Thử hàm gốc với [] trả 0, chỉ TF 10 trả 5
- **Ảnh hưởng đến hệ thống** — Điểm nháp sai có thể dẫn dắt người duyệt
- **Phương án chỉnh sửa** — Xác thực đúng tập mã duy nhất, số hữu hạn và miền điểm trước khi lưu. Báo lỗi có thể thử lại
- **Các file dự kiến cần thay đổi** — backend/src/services/aiGrading.service.js
- **Rủi ro khi chỉnh sửa** — Tăng tỉ lệ phải chấm lại
- **Cách kiểm thử sau khi sửa** — TC-8 · Giả lập thiếu, trùng, sai mã, ngoài miền và bài trắng. Chỉ dữ liệu hợp lệ hoặc nhánh trắng có chủ đích được chấm
- **Thời gian dự kiến** — 5 giờ
- **Trạng thái xác minh** — CONFIRMED · thử hàm cô lập

## BUG-009 · Luồng thật gửi cả Speaking cho AI

- **P5.1** PARTIAL · compose.yaml, aiGrading.service.js, exam.service.js, MockExamsPage.tsx. Local chỉ gửi Writing, không có key thì chuyển chấm tay. Cần thử provider giả.

- **Mã lỗi** — BUG-009
- **Tên lỗi** — Luồng thật gửi cả Speaking cho AI
- **Module** — Phạm vi khóa luận
- **Mức độ nghiêm trọng** — HIGH
- **Mức độ ưu tiên** — P1
- **Đường dẫn file** — backend/src/services/aiGrading.service.js, backend/src/services/exam.service.js, frontend/src/pages/exams/MockExamsPage.tsx, README.MD
- **Dòng code liên quan** — backend/src/services/aiGrading.service.js L238–255,498–525 · backend/src/services/exam.service.js L1067–1072 · frontend/src/pages/exams/MockExamsPage.tsx L538 · README.MD L103–109
- **Mô tả vấn đề** — Luồng thật gửi cả Speaking cho AI khi nộp vstep có audio và dịch vụ hoạt động
- **Bằng chứng** — Khóa luận PDF trang 93,107 nêu Nói chấm thủ công. Code chọn cả hai kỹ năng và tạo input audio tự động
- **Nguyên nhân gốc rễ** — Phạm vi thực thi và mô tả đánh giá khác nhau
- **Điều kiện xảy ra lỗi** — Nộp VSTEP có audio và dịch vụ hoạt động
- **Kết quả mong đợi** — Chốt rõ phạm vi với nhóm, demo đúng tài liệu
- **Kết quả thực tế** — Code chọn cả hai kỹ năng và tạo input audio tự động
- **Ảnh hưởng đến hệ thống** — Phát sinh xử lý audio bên ngoài và chi phí ngoài mô tả. Chưa chứng minh có truyền thực tế
- **Phương án chỉnh sửa** — Sau phê duyệt, thêm chế độ demo chỉ Writing, giữ nghe và chấm Nói thủ công, đồng bộ tài liệu
- **Các file dự kiến cần thay đổi** — backend/src/services/aiGrading.service.js, backend/src/services/exam.service.js, frontend/src/pages/exams/MockExamsPage.tsx, README.MD
- **Rủi ro khi chỉnh sửa** — Lọc nhầm làm mất phần Nói khỏi màn duyệt
- **Cách kiểm thử sau khi sửa** — TC-9 · Mock provider ghi loại input. Chế độ khóa luận không gửi audio, giáo viên vẫn chấm đủ ba phần
- **Thời gian dự kiến** — 6 giờ
- **Trạng thái xác minh** — CONFIRMED · phân tích tĩnh

## BUG-010 · Restart sớm có thể giữ bài ở processing

- **P2.3** PARTIAL · aiGrading.service.js, server.js, 20261212_worker.sql dùng khóa phiên PostgreSQL thay heartbeat. Quét mỗi phút, giới hạn ba lượt, migration đạt. Cần thử ngắt tiến trình.

- **Mã lỗi** — BUG-010
- **Tên lỗi** — Restart sớm có thể giữ bài ở processing
- **Module** — Hàng đợi AI
- **Mức độ nghiêm trọng** — HIGH
- **Mức độ ưu tiên** — P1
- **Đường dẫn file** — backend/src/services/aiGrading.service.js, backend/server.js, backend/src/services/exam.service.js
- **Dòng code liên quan** — backend/src/services/aiGrading.service.js L459–463,486–494,585–599 · backend/server.js L30–47 · backend/src/services/exam.service.js L1102–1104
- **Mô tả vấn đề** — Restart sớm có thể giữ bài ở processing khi tiến trình dừng giữa chấm và khởi động lại sau 1 phút
- **Bằng chứng** — Phục hồi chỉ lúc boot với tuổi trên 10 phút. Job trẻ bị bỏ qua, processing cản chạy lại
- **Nguyên nhân gốc rễ** — Không thấy lượt quét tiếp theo cho job mồ côi
- **Điều kiện xảy ra lỗi** — Tiến trình dừng giữa chấm và khởi động lại sau 1 phút
- **Kết quả mong đợi** — Tự phục hồi an toàn khi hết hạn giữ việc
- **Kết quả thực tế** — Job trẻ bị bỏ qua, processing cản chạy lại
- **Ảnh hưởng đến hệ thống** — Giáo viên có thể kẹt ở trạng thái đang chấm
- **Phương án chỉnh sửa** — Theo dõi chủ xử lý và heartbeat, quét định kỳ, claim nguyên tử, giới hạn retry
- **Các file dự kiến cần thay đổi** — backend/src/services/aiGrading.service.js, backend/server.js, backend/src/services/exam.service.js, backend/src/config/migrations/<mới>.sql
- **Rủi ro khi chỉnh sửa** — Chạy hai lần làm tốn quota
- **Cách kiểm thử sau khi sửa** — TC-10 · Dừng worker phút 1, khởi động lại, tăng đồng hồ qua hạn. Một kết quả duy nhất, job sống không bị nhận lại
- **Thời gian dự kiến** — 8 giờ
- **Trạng thái xác minh** — CONFIRMED · phân tích tĩnh

## BUG-011 · Lỗi truy vấn trông như không có bài chờ

- **P4.3** PARTIAL · dashboard.service.js, AdminDashboard.tsx, TeacherDashboard.tsx dùng null khi không đếm được. Đã build.

- **Mã lỗi** — BUG-011
- **Tên lỗi** — Lỗi truy vấn trông như không có bài chờ
- **Module** — Dashboard
- **Mức độ nghiêm trọng** — MEDIUM
- **Mức độ ưu tiên** — P2
- **Đường dẫn file** — backend/src/services/dashboard.service.js, frontend/src/pages/portal/dashboard/AdminDashboard.tsx
- **Dòng code liên quan** — backend/src/services/dashboard.service.js L55–67,116–117 · frontend/src/pages/portal/dashboard/AdminDashboard.tsx L142–143
- **Mô tả vấn đề** — Lỗi truy vấn trông như không có bài chờ khi một truy vấn đếm thất bại
- **Bằng chứng** — catch thay bằng count 0, DTO vẫn hiển thị số
- **Nguyên nhân gốc rễ** — Gộp lỗi với tập rỗng
- **Điều kiện xảy ra lỗi** — Một truy vấn đếm thất bại
- **Kết quả mong đợi** — Phân biệt chưa tải được và 0 thật
- **Kết quả thực tế** — catch thay bằng count 0, DTO vẫn hiển thị số
- **Ảnh hưởng đến hệ thống** — Bỏ sót bài chưa chấm
- **Phương án chỉnh sửa** — Trả trạng thái thiếu dữ liệu theo widget, log mã lỗi đã lọc, thêm retry ở frontend/src/pages/portal/dashboard/AdminDashboard.tsx
- **Các file dự kiến cần thay đổi** — backend/src/services/dashboard.service.js, frontend/src/pages/portal/dashboard/AdminDashboard.tsx
- **Rủi ro khi chỉnh sửa** — Phải cập nhật kiểu dữ liệu
- **Cách kiểm thử sau khi sửa** — TC-11 · Mock thiếu dữ liệu, lỗi và có 2 bài. Hiển thị lần lượt 0, không khả dụng và 2
- **Thời gian dự kiến** — 3 giờ
- **Trạng thái xác minh** — CONFIRMED · phân tích tĩnh

## BUG-012 · Xóa hết văn bản không cập nhật nháp

- **P2.2** PARTIAL · StudentMockExamTakePage.tsx gửi cả văn bản rỗng, tuần tự hóa request. Đợi thử reload.

- **Mã lỗi** — BUG-012
- **Tên lỗi** — Xóa hết văn bản không cập nhật nháp
- **Module** — Thi Writing
- **Mức độ nghiêm trọng** — MEDIUM
- **Mức độ ưu tiên** — P2
- **Đường dẫn file** — frontend/src/pages/exams/StudentMockExamTakePage.tsx
- **Dòng code liên quan** — frontend/src/pages/exams/StudentMockExamTakePage.tsx L268–282,566–569,660–677
- **Mô tả vấn đề** — Xóa hết văn bản không cập nhật nháp khi đã lưu nội dung rồi xóa hết và tải lại trước nộp
- **Bằng chứng** — Điều kiện a.answerText loại chuỗi rỗng nên không gửi thay đổi xóa
- **Nguyên nhân gốc rễ** — Lọc theo giá trị thay vì câu đã chỉnh
- **Điều kiện xảy ra lỗi** — Đã lưu nội dung rồi xóa hết và tải lại trước nộp
- **Kết quả mong đợi** — Bản nháp phục hồi rỗng
- **Kết quả thực tế** — Điều kiện a.answerText loại chuỗi rỗng nên không gửi thay đổi xóa
- **Ảnh hưởng đến hệ thống** — Có thể hiện lại bài viết cũ
- **Phương án chỉnh sửa** — Theo dõi câu thay đổi, gửi xóa rõ ràng và kiểm soát thứ tự phản hồi
- **Các file dự kiến cần thay đổi** — frontend/src/pages/exams/StudentMockExamTakePage.tsx
- **Rủi ro khi chỉnh sửa** — Xóa nhầm nếu request cũ về sau
- **Cách kiểm thử sau khi sửa** — TC-12 · Gõ, đợi lưu, xóa, đợi lưu, tải lại. Không xuất hiện nội dung cũ
- **Thời gian dự kiến** — 4 giờ
- **Trạng thái xác minh** — CONFIRMED · phân tích tĩnh

## BUG-013 · Tải thất bại vẫn hiện đang upload

- **P4.1** PARTIAL · StudentMockExamTakePage.tsx giữ blob và URL để thử lại, trạng thái lỗi từng file. Cần thử mạng yếu.

- **Mã lỗi** — BUG-013
- **Tên lỗi** — Tải thất bại vẫn hiện đang upload
- **Module** — Thi Speaking
- **Mức độ nghiêm trọng** — MEDIUM
- **Mức độ ưu tiên** — P2
- **Đường dẫn file** — frontend/src/pages/exams/StudentMockExamTakePage.tsx
- **Dòng code liên quan** — frontend/src/pages/exams/StudentMockExamTakePage.tsx L695–703,735–739,838–847
- **Mô tả vấn đề** — Tải thất bại vẫn hiện đang upload khi upload recording bị reject
- **Bằng chứng** — Chỉ nhánh thành công đặt ready. Catch chỉ hiện toast, finally chỉ reset submitting
- **Nguyên nhân gốc rễ** — Thiếu chuyển trạng thái lỗi từng bản ghi
- **Điều kiện xảy ra lỗi** — Upload recording bị reject
- **Kết quả mong đợi** — Giữ blob và cho thử lại hoặc thu lại
- **Kết quả thực tế** — Catch chỉ hiện toast, finally chỉ reset submitting
- **Ảnh hưởng đến hệ thống** — Giao diện báo bận, khóa nút ghi
- **Phương án chỉnh sửa** — Bắt lỗi riêng từng file và phục hồi ready hoặc error, giữ kết quả tải trước
- **Các file dự kiến cần thay đổi** — frontend/src/pages/exams/StudentMockExamTakePage.tsx
- **Rủi ro khi chỉnh sửa** — Gửi lặp file đã thành công
- **Cách kiểm thử sau khi sửa** — TC-13 · Mock lỗi ở file thứ hai. Nút ghi mở lại, thử lại không làm mất file thứ nhất
- **Thời gian dự kiến** — 3 giờ
- **Trạng thái xác minh** — CONFIRMED · phân tích tĩnh

## BUG-014 · Overall nhận null như điểm 0

- **P3.2** OK · examScoring.js và review.test.js. Đã thử null, thiếu, chuỗi, số ngoài miền và 0.

- **Mã lỗi** — BUG-014
- **Tên lỗi** — Overall nhận null như điểm 0
- **Module** — Điểm VSTEP
- **Mức độ nghiêm trọng** — MEDIUM
- **Mức độ ưu tiên** — P2
- **Đường dẫn file** — backend/src/services/examScoring.js, backend/src/services/exam.service.js
- **Dòng code liên quan** — backend/src/services/examScoring.js L28–32 · backend/src/services/exam.service.js L1210–1214
- **Mô tả vấn đề** — Overall nhận null như điểm 0 khi kỹ năng có score10 bằng null
- **Bằng chứng** — Thử trực tiếp Listening null và ba kỹ năng 8 trả 6. Khóa bị thiếu hẳn trả null
- **Nguyên nhân gốc rễ** — Ép Number trước kiểm tra dữ liệu
- **Điều kiện xảy ra lỗi** — Kỹ năng có score10 bằng null
- **Kết quả mong đợi** — Chưa đủ điểm thì chưa có overall
- **Kết quả thực tế** — Khóa bị thiếu hẳn trả null
- **Ảnh hưởng đến hệ thống** — Rủi ro sai tổng nếu dữ liệu cũ chứa null, chưa thấy DB thật
- **Phương án chỉnh sửa** — Kiểm tra null, chuỗi rỗng, hữu hạn và khoảng trước chuyển số, giữ 0 thật
- **Các file dự kiến cần thay đổi** — backend/src/services/examScoring.js, backend/src/services/exam.service.js
- **Rủi ro khi chỉnh sửa** — Cần hỗ trợ số dạng chuỗi từ PostgreSQL
- **Cách kiểm thử sau khi sửa** — TC-14 · Thử null, thiếu khóa, chuỗi trắng, 0, 10 và ngoài miền. 0 và ba điểm 8 vẫn trả 6
- **Thời gian dự kiến** — 2 giờ
- **Trạng thái xác minh** — CONFIRMED · thử hàm cô lập

## BUG-015 · Tên cột tham chiếu phương án khác nhau

- **P3.1** OK · exam.service.js. DDL và PostgreSQL xác nhận FK selected_option_id. Đã sửa tham chiếu kiểm tra xóa.

- **Mã lỗi** — BUG-015
- **Tên lỗi** — Tên cột tham chiếu phương án khác nhau
- **Module** — Ngân hàng đề
- **Mức độ nghiêm trọng** — HIGH
- **Mức độ ưu tiên** — P1
- **Đường dẫn file** — backend/src/services/exam.service.js
- **Dòng code liên quan** — backend/src/services/exam.service.js L314–325,611,968–971
- **Mô tả vấn đề** — Tên cột tham chiếu phương án khác nhau khi sửa câu và bỏ một lựa chọn
- **Bằng chứng** — Kiểm tra xóa dùng question_option_id, lưu và đọc dùng selected_option_id. Không có DDL nền để xác định cột thật
- **Nguyên nhân gốc rễ** — Giả thuyết cần đo hoặc kiểm chứng. Các truy vấn tham chiếu hai tên
- **Điều kiện xảy ra lỗi** — Sửa câu và bỏ một lựa chọn
- **Kết quả mong đợi** — Bảo toàn phương án đã được chọn
- **Kết quả thực tế** — Không có DDL nền để xác định cột thật
- **Ảnh hưởng đến hệ thống** — Có thể lỗi SQL hoặc sai liên kết
- **Phương án chỉnh sửa** — Đối chiếu catalog và FK trước khi sửa. Nếu khác, thống nhất tên đúng và giữ phương án đã được tham chiếu
- **Các file dự kiến cần thay đổi** — backend/src/services/exam.service.js
- **Rủi ro khi chỉnh sửa** — Thay đổi lịch sử đề
- **Cách kiểm thử sau khi sửa** — TC-15 · Sửa câu chưa thi và đã thi, đối chiếu đáp án cũ và rollback khi có lỗi
- **Thời gian dự kiến** — 4 giờ
- **Trạng thái xác minh** — POTENTIAL · phân tích tĩnh

## BUG-016 · Chờ chấm lại có thể vượt hạn HTTP

- **P4.4** PARTIAL · exam.controller.js và MockExamsPage.tsx nhận 202 và cập nhật trạng thái tối đa 120 lượt. Đợi mô phỏng provider chậm.

- **Mã lỗi** — BUG-016
- **Tên lỗi** — Chờ chấm lại có thể vượt hạn HTTP
- **Module** — AI và proxy
- **Mức độ nghiêm trọng** — MEDIUM
- **Mức độ ưu tiên** — P2
- **Đường dẫn file** — frontend/src/api.ts, backend/src/controllers/exam.controller.js, backend/src/services/aiGrading.service.js, frontend/nginx.conf
- **Dòng code liên quan** — frontend/src/api.ts L7,210,263 · backend/src/controllers/exam.controller.js L46–54 · backend/src/services/aiGrading.service.js L8,294–298,314–320,579–582 · frontend/nginx.conf L22–29
- **Mô tả vấn đề** — Chờ chấm lại có thể vượt hạn HTTP khi chấm lại nhiều mục chậm hoặc có bài đợi trước
- **Bằng chứng** — Client đặt 180 giây, controller chờ toàn job nối tiếp, mỗi yêu cầu có thể chờ 120 giây. API proxy thường không khai báo timeout riêng
- **Nguyên nhân gốc rễ** — Giả thuyết cần đo hoặc kiểm chứng. Thời gian chờ request không theo độ dài hàng đợi
- **Điều kiện xảy ra lỗi** — Chấm lại nhiều mục chậm hoặc có bài đợi trước
- **Kết quả mong đợi** — Theo dõi tiến độ sau khi nhận job
- **Kết quả thực tế** — API proxy thường không khai báo timeout riêng
- **Ảnh hưởng đến hệ thống** — Có thể báo lỗi dù server vẫn chạy
- **Phương án chỉnh sửa** — Trả 202 cùng runId sau enqueue và truy vấn trạng thái có giới hạn, không tự gửi lại
- **Các file dự kiến cần thay đổi** — frontend/src/api.ts, backend/src/controllers/exam.controller.js, backend/src/services/aiGrading.service.js, frontend/nginx.conf, frontend/src/pages/exams/MockExamsPage.tsx
- **Rủi ro khi chỉnh sửa** — Thay hợp đồng API cần tương thích client
- **Cách kiểm thử sau khi sửa** — TC-16 · Giả lập hai lượt 100 giây. Kiểm tra nhận mã sớm, không nhân đôi và thấy kết quả cuối
- **Thời gian dự kiến** — 6 giờ
- **Trạng thái xác minh** — POTENTIAL · phân tích tĩnh

## BUG-017 · Cổng upstream cố định

- **P1.3** BLOCKED Docker · compose.yaml cố định backend:3001 và chỉ thay cổng host. Đợi kiểm chứng proxy trong container.

- **Mã lỗi** — BUG-017
- **Tên lỗi** — Cổng upstream cố định
- **Module** — Docker mạng
- **Mức độ nghiêm trọng** — MEDIUM
- **Mức độ ưu tiên** — P2
- **Đường dẫn file** — docker-compose.prod.yml, backend/server.js, frontend/nginx.conf
- **Dòng code liên quan** — docker-compose.prod.yml L26,50 · backend/server.js L8,39 · frontend/nginx.conf L11,23,32,41
- **Mô tả vấn đề** — Cổng upstream cố định khi port nội bộ khác 3001
- **Bằng chứng** — Health dùng PORT trong khi Nginx luôn gọi backend:3001
- **Nguyên nhân gốc rễ** — Giả thuyết cần đo hoặc kiểm chứng. Hai nguồn cấu hình
- **Điều kiện xảy ra lỗi** — PORT nội bộ khác 3001
- **Kết quả mong đợi** — Health và API cùng đích
- **Kết quả thực tế** — Health dùng PORT trong khi Nginx luôn gọi backend:3001
- **Ảnh hưởng đến hệ thống** — UI có thể không gọi được API dù health backend xanh
- **Phương án chỉnh sửa** — Cố định cổng container 3001, cho đổi cổng frontend trên host
- **Các file dự kiến cần thay đổi** — docker-compose.prod.yml, backend/server.js, frontend/nginx.conf
- **Rủi ro khi chỉnh sửa** — Sai mapping môi trường cũ
- **Cách kiểm thử sau khi sửa** — TC-17 · Đổi cổng host, kiểm tra API, SSE, uploads, health qua proxy
- **Thời gian dự kiến** — 2 giờ
- **Trạng thái xác minh** — POTENTIAL · phân tích tĩnh

## BUG-018 · Số truy vấn tăng theo số buổi

- **P6.2** PARTIAL · schedule.service.js gom truy vấn preview và insert bằng jsonb_to_recordset. PostgreSQL 17.12, 20 mẫu sau khởi động, bỏ bước xây mẫu lịch, bảng trống. p95 10/100 buổi từ 6,50/48,15 ms còn 1,64/2,09 ms. Cần so xung đột với dữ liệu.

- **Mã lỗi** — BUG-018
- **Tên lỗi** — Số truy vấn tăng theo số buổi
- **Module** — Lập lịch
- **Mức độ nghiêm trọng** — MEDIUM
- **Mức độ ưu tiên** — P2
- **Đường dẫn file** — backend/src/services/schedule.service.js
- **Dòng code liên quan** — backend/src/services/schedule.service.js L142–151,178–185,464
- **Mô tả vấn đề** — Số truy vấn tăng theo số buổi khi xem trước và sinh lịch dài
- **Bằng chứng** — Mỗi buổi có await tìm xung đột rồi khi tạo có INSERT riêng
- **Nguyên nhân gốc rễ** — Giả thuyết cần đo hoặc kiểm chứng. Xử lý tuần tự từng buổi
- **Điều kiện xảy ra lỗi** — Xem trước và sinh lịch dài
- **Kết quả mong đợi** — Đo được chi phí và giữ nguyên danh sách xung đột
- **Kết quả thực tế** — Mỗi buổi có await tìm xung đột rồi khi tạo có INSERT riêng
- **Ảnh hưởng đến hệ thống** — Có thể chậm khi nhiều lớp, chưa đo độ trễ
- **Phương án chỉnh sửa** — Đếm truy vấn trước, chỉ gom theo khoảng ngày và insert theo lô khi cần
- **Các file dự kiến cần thay đổi** — backend/src/services/schedule.service.js
- **Rủi ro khi chỉnh sửa** — Sai giao khoảng thời gian
- **Cách kiểm thử sau khi sửa** — TC-18 · So 10 và 100 buổi cùng phòng và giáo viên, đối chiếu từng xung đột, p95 và rollback
- **Thời gian dự kiến** — 5 giờ
- **Trạng thái xác minh** — POTENTIAL · phân tích tĩnh

## BUG-019 · Model mặc định khác giữa hai cách chạy

- **P7.1** OK · docker-compose.prod.yml dùng mặc định model từ aiGrading.service.js khi không có override. Chưa gọi dịch vụ thật.

- **Mã lỗi** — BUG-019
- **Tên lỗi** — Model mặc định khác giữa hai cách chạy
- **Module** — Cấu hình AI
- **Mức độ nghiêm trọng** — LOW
- **Mức độ ưu tiên** — P3
- **Đường dẫn file** — backend/src/services/aiGrading.service.js, docker-compose.prod.yml
- **Dòng code liên quan** — backend/src/services/aiGrading.service.js L5–8 · docker-compose.prod.yml L39
- **Mô tả vấn đề** — Model mặc định khác giữa hai cách chạy khi không đặt model ở cả hai môi trường
- **Bằng chứng** — Mã mặc định gemini-3.8-flash, Compose dùng gemini-3.5-flash-lite
- **Nguyên nhân gốc rễ** — Hai giá trị mặc định
- **Điều kiện xảy ra lỗi** — Không đặt model ở cả hai môi trường
- **Kết quả mong đợi** — Có thể tái lập cùng cấu hình
- **Kết quả thực tế** — Mã mặc định gemini-3.8-flash, Compose dùng gemini-3.5-flash-lite
- **Ảnh hưởng đến hệ thống** — Khó so sánh kết quả. Chưa xác minh khả dụng model
- **Phương án chỉnh sửa** — Chọn một nguồn cấu hình sau kiểm chứng, lưu model và phiên bản prompt khi demo
- **Các file dự kiến cần thay đổi** — backend/src/services/aiGrading.service.js, docker-compose.prod.yml
- **Rủi ro khi chỉnh sửa** — Đổi chi phí nếu thay model
- **Cách kiểm thử sau khi sửa** — TC-19 · So sánh config khi thiếu và khi có override, không gọi provider
- **Thời gian dự kiến** — 1 giờ
- **Trạng thái xác minh** — CONFIRMED · phân tích tĩnh

## BUG-020 · Bổ sung ngưỡng đánh giá k6

- **P6.3** BLOCKED k6 · k6-benchmark/vstep-workflow.js có ngưỡng thử nghiệm điều chỉnh được P95_MS, MAX_ERROR_RATE và MIN_COMPLETION_RATE. Chưa chốt SLA.

- **Mã lỗi** — BUG-020
- **Tên lỗi** — Bổ sung ngưỡng đánh giá k6
- **Module** — Kiểm thử tải
- **Mức độ nghiêm trọng** — IMPROVEMENT
- **Mức độ ưu tiên** — P3
- **Đường dẫn file** — k6-benchmark/vstep-workflow.js
- **Dòng code liên quan** — k6-benchmark/vstep-workflow.js L26
- **Mô tả vấn đề** — Bổ sung ngưỡng đánh giá k6 khi dùng kết quả tải làm điều kiện nghiệm thu
- **Bằng chứng** — Ngưỡng max>=0 dùng để xuất thống kê từng bước
- **Nguyên nhân gốc rễ** — Chưa có ngân sách chờ được duyệt tại đây
- **Điều kiện xảy ra lỗi** — Dùng kết quả tải làm điều kiện nghiệm thu
- **Kết quả mong đợi** — Có tiêu chí cho độ trễ và tỉ lệ lỗi
- **Kết quả thực tế** — Ngưỡng max>=0 dùng để xuất thống kê từng bước
- **Ảnh hưởng đến hệ thống** — Không kết luận chất lượng chỉ từ ngưỡng này
- **Phương án chỉnh sửa** — Đo baseline máy demo rồi chốt p95 và tỉ lệ lỗi cho từng bước
- **Các file dự kiến cần thay đổi** — k6-benchmark/vstep-workflow.js
- **Rủi ro khi chỉnh sửa** — Ngưỡng quá chặt gây nhiễu
- **Cách kiểm thử sau khi sửa** — TC-20 · Chạy fixture nhanh và chậm trên hệ cô lập, ca vượt ngưỡng phải báo thất bại
- **Thời gian dự kiến** — 2 giờ
- **Trạng thái xác minh** — IMPROVEMENT · phân tích tĩnh

## BUG-021 · Thiếu cấu hình ESLint frontend

- Module và file, dòng tham chiếu sau sửa — frontend/package.json L10, frontend/.eslintrc.cjs
- Mức độ và ưu tiên — MEDIUM · P2
- Bằng chứng và điều kiện trước sửa — npm run lint thoát vì không tìm được cấu hình trên bản gốc.
- Ảnh hưởng — Thiếu cấu hình ESLint frontend.
- Giải pháp, kết quả mong đợi và phép thử — Thêm parser TypeScript, kiểm tra quy tắc Hooks và lỗi JS, giữ giới hạn cảnh báo 0. Chạy lint mới và tsc độc lập.
- Rủi ro — Lint không thay thế kiểm tra type hay a11y.
- Xác minh — OK. Phần phát sinh tính trong P7.2, không có chấm công riêng.

## BUG-022 · Log Gemini chứa phản hồi thô

- Module và file, dòng tham chiếu sau sửa — backend/src/services/aiGrading.service.js L65–111, backend/src/app.js L119–131
- Mức độ và ưu tiên — HIGH · P1
- Bằng chứng và điều kiện trước sửa — Nhánh provider lỗi từng in body và chuyển thông báo tùy ý sang lỗi ứng dụng.
- Ảnh hưởng — Log Gemini chứa phản hồi thô.
- Giải pháp, kết quả mong đợi và phép thử — Giữ mã trạng thái và thông báo nội bộ. Thử thông báo giả nhạy cảm và 429, không ghi raw body.
- Rủi ro — Cần ID tương quan khi chẩn đoán sâu.
- Xác minh — OK. Phần phát sinh tính trong P6.1, không có chấm công riêng.

## BUG-023 · Khoảng trống giữa commit nộp và tạo job

- Module và file, dòng tham chiếu sau sửa — backend/src/services/exam.service.js L1074–1090, backend/src/services/aiGrading.service.js L439–484
- Mức độ và ưu tiên — HIGH · P1
- Bằng chứng và điều kiện trước sửa — Bản đầu commit trước setImmediate, nếu tiến trình ngừng có thể còn pending_ai không có run.
- Ảnh hưởng — Khoảng trống giữa commit nộp và tạo job.
- Giải pháp, kết quả mong đợi và phép thử — Tạo run trong savepoint cùng transaction. Khi lỗi tạo job, giữ bài và chuyển ai_failed. Test kiểm tra có run ngay sau HTTP nộp.
- Rủi ro — Cần diễn tập ngắt tiến trình ở thời điểm commit.
- Xác minh — PARTIAL. Phần phát sinh tính trong P2.3, không có chấm công riêng.

## BUG-024 · Nộp lặp tiêu tốn lượt thi kế tiếp

- Module và file, dòng tham chiếu sau sửa — backend/src/services/exam.service.js L869–907,953–958, frontend/src/pages/exams/StudentMockExamTakePage.tsx L432–433,675–791
- Mức độ và ưu tiên — HIGH · P1
- Bằng chứng và điều kiện trước sửa — Khi attempt_limit=2, lần gửi trùng trả 200 thay vì 409 vì save/submit dùng helper tự tạo lượt.
- Ảnh hưởng — Nộp lặp tiêu tốn lượt thi kế tiếp.
- Giải pháp, kết quả mong đợi và phép thử — Chỉ start được tạo lượt. Gắn attemptId mới trên UI. Test nộp lặp, lưu muộn, sai lượt đều 409 và còn đúng một lượt.
- Rủi ro — Client cũ phải gọi start trước khi lưu hoặc nộp.
- Xác minh — OK. Phần phát sinh tính trong P2.1, không có chấm công riêng.

## BUG-025 · Đề mở bằng Speaking có thể kích hoạt ghi trước khi bắt đầu

- Module và file, dòng tham chiếu sau sửa — frontend/src/pages/exams/StudentMockExamTakePage.tsx L526–567
- Mức độ và ưu tiên — MEDIUM · P2
- Bằng chứng và điều kiện trước sửa — Effect ban đầu không kiểm tra started khi section đầu là Speaking.
- Ảnh hưởng — Đề mở bằng Speaking có thể kích hoạt ghi trước khi bắt đầu.
- Giải pháp, kết quả mong đợi và phép thử — Thêm điều kiện bắt đầu trước khi chạy bộ đếm. Kiểm tra với fixture Audio rút gọn và microphone giả.
- Rủi ro — Cần kiểm thử thêm quyền mic trên thiết bị thật.
- Xác minh — PARTIAL. Phần phát sinh tính trong P2.1, không có chấm công riêng.


## BUG-026 · Đồng hồ thi thử · 12/12/2026

HIGH · P1 · CONFIRMED → đã sửa và xác minh trên môi trường QA.
StudentMockExamTakePage.tsx (startExam cũ, dòng 427–450) khởi tạo lại kỹ năng đầu tiên và giới hạn bằng thời gian chung từ exam.service.js (startAttempt cũ, dòng 900–916). Khi thời gian chung lớn hơn thời lượng kỹ năng, học viên có thể được cấp lại toàn bộ thời gian hiển thị. Cần giữ nguyên hạn của lượt thi ngay cả khi chuyển sớm. Đã thêm mốc kỹ năng trong PostgreSQL, đồng bộ khi vào lại và tính theo hạn. Rủi ro với lượt cũ được nêu trong FINAL_REPORT. Ước tính ban đầu cho thay đổi và hồi quy 4–6 giờ công.


## BUG-027 · Tiếp tục bài thi · 12/12/2026

Yêu cầu UX · Đã xử lý. StudentMockExamTakePage.tsx trước đây khởi tạo started=false cho mọi lượt thi thử và chọn Part đầu. Nay kiểm tra latest_attempt_status và đồng bộ đúng ID trước khi mở bài.
