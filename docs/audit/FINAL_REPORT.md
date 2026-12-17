# Kết quả chỉnh sửa dự án · 12/12/2026

**Đã qua kiểm thử cục bộ có giới hạn. Chưa đạt nghiệm thu toàn hệ thống.** 10 phase đã được xử lý theo thứ tự. 20/28 task đạt trong phạm vi nêu dưới đây, 4 task kiểm tra một phần và 4 task BLOCKED. Không quy đổi thành phần trăm hoàn thiện sản phẩm. Đầu vào là QuanLyTrungTamNgoaiNgu(1).zip, SHA-256 d5d3ae4eda8b5314a7aeb473853bbab7cbf57396892936df5f1baaf2a48deb5c. FIX_PLAN gửi lại trùng từng byte với bản đã lập.

## Cách chạy bản bàn giao

Giải nén và mở terminal ở thư mục có compose.yaml, chạy `docker compose up --build`. Mở [đăng nhập](http://localhost:8080/demo/login) khi health đã sẵn sàng. README.MD hướng dẫn lấy thông tin đăng nhập cục bộ, đổi cổng, khởi động lại và tạo dữ liệu demo. Đây là lệnh cấu hình cho máy có Docker. Môi trường đánh giá chưa chạy lệnh này thành công. Mặc định không gửi audio cho AI. Nếu không cấu hình khóa thì chấm tay. Bản bàn giao có 4 tài khoản giả khi khởi tạo, không có sẵn lớp hay đề thi hoàn chỉnh. Đề kiểm thử rút gọn chỉ có trong DB QA.

## Thực hiện theo Phase

| Phase | Thay đổi và kiểm thử | Phần còn lại |
|---|---|---|
| 0 | Giữ nguyên ZIP, kiểm tra hash, lọc tệp phát hành, xác định đúng DDL lịch sử và phạm vi demo | Nếu bản ZIP cũ từng được chia sẻ, chủ tài khoản cần kiểm tra và xoay khóa thực đã lộ. Không kiểm tra hiệu lực khóa cũ. |
| 1 | Thêm Compose mặc định, 2 build context, volume riêng và khởi tạo khóa ngẫu nhiên. Tách 42 bảng nền cùng hàm, FK, index, trigger từ db0709.sql ở commit 90729b3. Chỉ lấy DDL tạo cấu trúc. Không đưa dump hay hàng dữ liệu vào ZIP. | P1.1, P1.3 BLOCKED. Chưa kiểm chứng khởi động Nginx, health, SSE và cổng trên Docker. |
| 2 | Lưu âm thanh trước nộp, retry có lưu URL, ghi nhận xóa văn bản, chờ lưu khi thoát. Khóa theo phiên PostgreSQL, quét job lại 60 giây, giới hạn 3 lần xử lý. Ghi job cùng transaction nộp, savepoint bảo vệ bài nộp. | P2.1, P2.3 PARTIAL. Cần thử ngắt mạng sát hạn, dừng worker thực, mất kết nối riêng và quota khi chạy lại. |
| 3 | Chuẩn hóa validation, giữ trọng số theo snapshot, kiểm tra đủ câu và phân biệt bỏ trống với 0. Xác minh FK lựa chọn. Giáo viên vẫn có thể sửa trực tiếp tổng câu sau khi đủ tiêu chí. | Chưa thử nâng cấp DB cũ có dữ liệu ngoài fixture. |
| 4 | Thêm trạng thái lỗi bản ghi, so điểm AI với người, hiển thị lịch sử, dashboard phân biệt lỗi và 0. Retry AI trả 202 và cập nhật giao diện theo trạng thái. | P4.4 PARTIAL. Chưa mô phỏng hai request 100 giây qua proxy thật. |
| 5 | Chế độ demo AI_WRITING_ONLY=true. Hai bài Writing tạo hai lượt text, ba phần Speaking do giáo viên chấm. Nếu thiếu khóa chuyển pending_manual. Thử thống kê ±0,5 và ±1. | Chưa xác nhận model có sẵn trong tài khoản, độ chính xác và chi phí thật. Không tái lập số liệu khóa luận. |
| 6 | Rà soát CORS và phiên, giới hạn nội dung log lỗi AI, gom truy vấn lịch. Ngưỡng k6 điều chỉnh bằng biến môi trường. | P6.3 BLOCKED. Không có k6 và ngân sách độ trễ máy demo. |
| 7 | Thống nhất nguồn model mặc định, thêm ESLint FE, tách hàm preview và kiểm tra chéo UI/API. Không thay phiên bản lớn. | Còn cảnh báo bundle lớn và cảnh báo thư viện cũ. |
| 8 | Cài sạch, chạy test đơn vị, API + PG, Chrome headless và lưu bằng chứng trong tài liệu này. | P8.2 PARTIAL. Đã thử bốn vai trò, nhiều bài giả và sự cố AI, chưa phủ hết QA-01 đến QA-11. |
| 9 | Hướng dẫn Docker, tài khoản, cách chạy kiểm thử, backup và restore. Đã thử bản sao lạnh PostgreSQL và media. | P9.2 BLOCKED. Chưa có máy thứ hai hay Docker volume thật. |

## Kết quả thực thi trên bản sao sạch

| Hạng mục | Kết quả |
|---|---|
| Cài đặt | Node 20.20.2, PostgreSQL 17.12. npm ci qua ở cả backend và frontend. Backend npm ci --omit=dev chạy trong thư mục tách biệt, nạp multer và busboy, /health xác nhận kết nối DB. |
| Lint và build | npm run lint thành công ở hai thư mục. Frontend tsc và Vite build đạt, 4,84 giây riêng Vite ở lượt cuối. JS chính trên 1,2 MB trước gzip, có cảnh báo chunk trên 500 kB. Backend chạy trực tiếp bằng Node, không có script build riêng. |
| Unit và mô phỏng | Backend npm test đạt 9/9, trong đó một script IRT không có assertion. Frontend npm test đạt 4/4 kiểm tra chung công thức. Đây là số mục Node báo, chưa phải coverage dòng mã. |
| PostgreSQL | Nạp DDL vào DB QA mới, chạy 11 migration và seed hai vòng. Không nhân đôi tài khoản. Kiểm tra rollback do vi phạm unique, bảo toàn phương án đã chọn và bỏ phương án chưa dùng trên giao dịch thử. |
| API và phiên | Đăng nhập, /auth/me và dashboard bốn vai trò, JWT hết hạn và thiếu JWT trả 401, kiểm tra origin thử, staff chấm trả 403, chưa duyệt không thể công bố. Lỗi đếm giả trả null, không có bài trả 0. |
| Làm bài | Ghi và xóa nháp text, tải WAV giả và đọc lại đúng từng byte. Sai lượt, nộp đôi và lưu sau nộp khi còn 2 lượt được phép trả 409. Trước sửa, nộp trùng trả 200 và tạo lượt mới. |
| AI và Human-in-the-Loop | Provider giả, không dùng dịch vụ thật. Kiểm tra retry 429, phản hồi thiếu tiêu chí dẫn đến trạng thái lỗi và chấm tay, không cấu hình provider, khôi phục job mồ côi, chấm lại trả HTTP 202. Kiểm tra nháp chưa công bố và chấm lại sau công bố. |
| Điểm | 8 Nghe, 6 Đọc, Viết 5 và 8 cho 7, Nói 6/7/8 cho 7. Tổng 7. Khi Task 2 thành 5 thì tổng 6,5. Browser chấm lại từng tiêu chí 8, giao diện giữ AI 6 và GV 8, học viên thấy 7,5 sau công bố. |
| Trình duyệt | Chromium headless + Playwright với Vite và API thật. Bốn vai trò đăng nhập qua bàn phím, dashboard không tràn chiều ngang tại 360, 768 và 1366 px. Mở trang thi/chấm. Chặn lưu trống 23 ô. Kiểm tra xóa nháp rồi vào lại và microphone giả, lỗi upload 503 rồi thử lại lưu được trước nộp. Không phải nghiệm thu đầy đủ bố cục hoặc phần cứng. |
| Lập lịch | Đo riêng preview sau khi thay bước sinh lịch bằng 10 hoặc 100 phiên giả giống thời điểm, bảng schedules trống. 1 lượt làm nóng và 20 lượt mẫu mỗi cỡ. p95 từ 6,50 còn 1,64 ms ở 10, từ 48,15 còn 2,09 ms ở 100. Kiểm tra riêng 2 buổi insert, xung đột giáo viên + lớp và giờ liền kề. Chưa đo tải đồng thời. |
| Phục hồi | Khởi động lại DB và backend, sau đó mở cụm PG sao chép khi dừng và thư mục media sao chép. Tổng 7,50 và SHA-256 WAV 1.644 byte trùng. Không thực hiện trên dữ liệu người dùng. |
| Docker | Kiểm tra cấu trúc YAML, đường dẫn và cổng bằng phân tích tĩnh. Không có Docker CLI/daemon, không chạy compose config, build image hoặc up. Không suy ra container chạy từ kết quả Node. |

Các script dùng lại nằm trong backend/qa. Một số mã lỗi 401, 403, 409, 429, 503 được tạo có chủ đích trong test âm. Không có thao tác push, deploy, thu tiền, gửi OTP hoặc gọi Gemini thật.

## Đối chiếu danh sách lỗi

20 phát hiện ban đầu gồm 19 vấn đề và 1 cải tiến. Bổ sung 5 mục trong quá trình thực hiện, gộp vào task đang có. OK thể hiện kiểm chứng trong phạm vi cụ thể của từng hàng. Giữ các mức nghiêm trọng ban đầu để truy vết.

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

## Trước khi nghiệm thu

1. Dùng Docker Desktop trên máy sạch. Chạy compose config --quiet, up --build, kiểm tra health, từng tài khoản, reload đường dẫn con, SSE, upload, restart và khôi phục volume sao chép. Không sử dụng volume thật khi thử.
2. Dùng bài giả dài đúng cấu trúc đề, thử mất mạng sát hạn và restart worker đang gọi AI. Thử độ trễ qua proxy, quota, retry và quyền truy cập bằng fixture hai tenant.
3. Kiểm tra Google, email và PayOS bằng sandbox riêng nếu phạm vi demo bao gồm các dịch vụ này. Chạy k6 sau khi chốt SLA, kiểm tra điểm danh, thu chi, bài tập thích ứng, thông báo, bàn phím và thiết bị thật. Chưa xác minh tất cả CRUD.
4. Ghi nhận các cảnh báo cài đặt, đặc biệt Multer 1.x, ESLint cũ. Lập nhánh riêng đánh giá tương thích trước nâng major. Chưa đủ cơ sở để triển khai production.

Muốn rollback mã, dùng ZIP nguồn nguyên bản trong môi trường biệt lập. Không chép lại khóa cũ vào gói chia sẻ. Giữ nguyên dữ liệu, sao lưu trước nâng cấp, không đưa DDL nền vào database đã có bảng. Không xóa lịch sử điểm. Thời lượng 130 giờ trong kế hoạch gốc là ước lượng, không phải thời gian đã sử dụng.

## Tệp thêm hoặc sửa trong bản bàn giao

- `DEPLOYMENT.md`
- `GEMINI_SETUP.md`
- `README.MD`
- `backend/.dockerignore`
- `backend/.env.example`
- `backend/qa/README.md`
- `backend/qa/browser.py`
- `backend/qa/regression.js`
- `backend/server.js`
- `backend/src/app.js`
- `backend/src/config/baseline.sql`
- `backend/src/config/database.js`
- `backend/src/config/demo.js`
- `backend/src/config/migrations/20261212_worker.sql`
- `backend/src/controllers/exam.controller.js`
- `backend/src/services/aiGrading.service.js`
- `backend/src/services/aiGradingTrial.service.js`
- `backend/src/services/compareScores.js`
- `backend/src/services/dashboard.service.js`
- `backend/src/services/exam.service.js`
- `backend/src/services/examScoring.js`
- `backend/src/services/gradingValidation.js`
- `backend/src/services/homework/mappers.js`
- `backend/src/services/registration.service.js`
- `backend/src/services/schedule.service.js`
- `backend/test/review.test.js`
- `compose.yaml`
- `docker-compose.prod.yml`
- `docs/audit/AUDIT_COVERAGE.md`
- `docs/audit/AUDIT_REPORT.md`
- `docs/audit/BUG_LIST.md`
- `docs/audit/CHANGELOG.md`
- `docs/audit/FINAL_REPORT.md`
- `docs/audit/FIX_PLAN.md`
- `docs/audit/PROGRESS.md`
- `docs/audit/PROJECT_OVERVIEW.md`
- `docs/audit/TEST_PLAN.md`
- `frontend/.dockerignore`
- `frontend/.eslintrc.cjs`
- `frontend/package.json`
- `frontend/src/pages/exams/MockExamsPage.tsx`
- `frontend/src/pages/exams/StudentMockExamTakePage.tsx`
- `frontend/src/pages/exams/reviewPreview.ts`
- `frontend/src/pages/portal/dashboard/AdminDashboard.tsx`
- `frontend/src/pages/portal/dashboard/TeacherDashboard.tsx`
- `frontend/test/scoring.test.cjs`
- `k6-benchmark/seed-loadtest.js`
- `k6-benchmark/vstep-workflow.js`


## BUG-026 · Đồng hồ thi thử · 12/12/2026

Kiểm thử Chromium ghi nhận Writing 60:00 → 59:58 sau tải lại → 59:55 sau thoát và vào lại. Chuyển sớm sang Reading rồi vào lại còn 59:57 và Listening bị khóa. Kiểm thử tích hợp mô phỏng 10 phút Listening đã trôi qua, còn xấp xỉ 30 phút. Hạn chung và giới hạn từng kỹ năng tiếp tục chạy kể cả khi đóng trang.
Lượt cũ chưa có mốc chuyển sớm dùng started_at và thời lượng cấu hình, nên không thể dựng lại chính xác những lần chuyển sớm trước cập nhật. Chưa khôi phục vị trí phát audio hoặc từng giây của bước chuẩn bị và ghi âm Speaking. Chưa chạy Docker tại đây. Trạng thái các hạng mục khác giữ nguyên.


## BUG-027 · Tiếp tục bài thi · 12/12/2026

Chromium mở lại Reading Part 3 với đáp án cũ và 59:58. Writing 60:00 → 59:58 → 59:56. Vị trí chi tiết chỉ lưu trên cùng trình duyệt và origin. Chưa xác minh cuộn trên mọi bố cục. Không lưu vị trí trong audio hay đoạn ghi âm đang thực hiện.
