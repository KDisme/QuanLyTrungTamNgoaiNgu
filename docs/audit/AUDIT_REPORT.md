> Mốc trước sửa. Những thông tin về lỗi và điều kiện chạy phía dưới là lịch sử. Đọc [FINAL_REPORT.md](FINAL_REPORT.md) và [PROGRESS.md](PROGRESS.md) để biết trạng thái sau kiểm thử.

# Báo cáo đánh giá phục vụ bảo vệ · 12/12/2026

Đọc PROJECT_OVERVIEW trước để hiểu luồng. Đối tượng là ZIP mới đính kèm, không thay bằng bản Docker trước đây. **Chưa đạt điều kiện demo độc lập trên máy sạch.** Cần giải quyết đồng thời cách dựng ứng dụng và schema PostgreSQL. Việc máy cũ có thể chạy với dữ liệu sẵn có chưa được kiểm chứng.

## Tổng hợp

| Mức | CONFIRMED | POTENTIAL | Tổng |
|---|---:|---:|---:|
| CRITICAL | 2 | 0 | 2 |
| HIGH | 8 | 1 | 9 |
| MEDIUM | 4 | 3 | 7 |
| LOW | 1 | 0 | 1 |
| Tổng vấn đề | 15 | 4 | 19 |

BUG-020 là một IMPROVEMENT riêng. BLOCKED mô tả phạm vi chưa chạy. Xác nhận tĩnh không có nghĩa hiện tượng đã xuất hiện trên máy người dùng. BUG-001/002 ở mức CRITICAL trong phạm vi khởi động máy mới. BUG-009 xác nhận sai khác tài liệu, không kết luận tính năng mở rộng sai nghiệp vụ.

## 10 ưu tiên trước bảo vệ

| Mã | Vấn đề | Tiêu chí cần đạt |
|---|---|---|
| BUG-003 | Gói bàn giao kèm cấu hình riêng và media | Chỉ có mẫu cấu hình và dữ liệu giả |
| BUG-001 | Thiếu điểm khởi chạy mặc định | Một lệnh dựng cả hai image từ mã nguồn |
| BUG-002 | Thiếu schema nền trên volume mới | Khởi tạo đủ FK trước khi API listen |
| BUG-004 | Thoát bài báo đã lưu dù âm thanh còn ở trình duyệt | Nghe lại đúng bản đã lưu hoặc nhận cảnh báo chưa lưu |
| BUG-005 | Có thể duyệt khi chưa nhập điểm | Chỉ duyệt khi đã xác nhận đủ phần bắt buộc hoặc ghi rõ lý do ngoại lệ |
| BUG-006 | Mất trọng số khi giáo viên sửa lại | Cùng bộ tiêu chí luôn cho cùng điểm |
| BUG-007 | Cột điểm AI có thể hiển thị điểm giáo viên | Điểm AI và điểm duyệt tách rõ, tra được phiên bản |
| BUG-008 | Phản hồi thiếu tiêu chí vẫn sinh điểm | Tách phản hồi lỗi khỏi bài bỏ trắng hợp lệ |
| BUG-010 | Restart sớm có thể giữ bài ở processing | Tự phục hồi an toàn khi hết hạn giữ việc |
| BUG-009 | Luồng thật gửi cả Speaking cho AI | Chốt rõ phạm vi với nhóm, demo đúng tài liệu |

## Kết quả thực thi

| Phép kiểm | Kết quả |
|---|---|
| node --check | 66 tệp JS backend, không có lỗi cú pháp được báo. Không kiểm tra resolve package lúc chạy. |
| node --test tại backend | Node 24.24.0, 4 pass, 0 fail, 115,31 ms lần ghi nhận. test-irt.js chỉ mô phỏng, ba test có assertion ở test/examScoring.test.js. |
| npm run build tại frontend | BLOCKED, tsc: not found, Vite chưa chạy. Backend chạy bằng Node trực tiếp, không có script build riêng. |
| npm run lint | FE thiếu eslint. BE chạy offline trả ENOTCACHED từ npx. Không kết luận lint sạch hay code lỗi. |
| YAML | Đọc được YAML Compose prod và hai workflow bằng PyYAML. Chưa xác nhận compose config, build image hay health thực tế. |
| Docker, integration, E2E, k6 | BLOCKED. Không có Docker/Podman, PostgreSQL CLI, k6, dependency cài sẵn hoặc cache npm phù hợp. Registry npm không thuộc mạng cho phép. Không dùng DB hay dịch vụ thật. |

### Thử hàm độc lập

- Gọi calculateVstepOverall từ module thật với ba kỹ năng 8. Kỹ năng còn lại undefined → null, null → 6, chuỗi rỗng → 6, số 0 → 6, số 11 → 9. Đây là kiểm tra biên hàm, chưa chứng minh dữ liệu như vậy đến được UI.
- Nạp aiGrading.service.js trong Node VM với pool giả, không gọi Gemini. calculateRubricScore cho Writing với [] → 0, chỉ TF 10 → 5, đủ [10,0,0,0] → 5, đủ [8,8,8,8] → 8. Nhánh thiếu mã không phân biệt được với cho 0. resumeQueuedRuns trên pool trả hàng rỗng chạy hai truy vấn và trả 0. Chưa mô phỏng restart trên PostgreSQL.
- Quét đường dẫn tương đối đơn giản trong src. Tham chiếu chưa tìm thấy ./fcm.pusher nằm trong chú thích của notificationPush/index.js dòng 2. Không ghi nhận là lỗi import. Không thay thế kiểm tra type và bundling.

## Nhận xét theo nhóm

1. **Kiến trúc và bảo trì.** Có lớp controller/service, nhưng exam.service.js khoảng 1.411 dòng gộp ngân hàng, kỳ thi, lưu bài và công bố. Công thức ở cả MockExamsPage.tsx 298–332 và examScoring.js. RoleDashboard.tsx từ dòng 40 chứa bản cũ dạng chú thích. schedule.controller.js 155–206 thao tác SQL trực tiếp khác quy ước README dòng 227. Ưu tiên test trước refactor, chưa có căn cứ loại phụ thuộc hoặc thay kiến trúc.
2. **Backend.** Có khóa FOR UPDATE khi thêm học viên (class.service.js 436–465), kiểm tra câu thuộc đề và giới hạn điểm. So sánh user.service.js 15–18 có chặn limit với exam.service.js 331–335 tính offset trực tiếp. Cần test đầu vào âm qua toàn bộ middleware trước kết luận. Sau commit submit, setImmediate mới lập job, cần kiểm tra dừng tiến trình giữa hai bước và khả năng phục hồi trong TC-10.
3. **Frontend.** Nhóm thi và chấm tập trung nhiều phát hiện nhất, đặc biệt tính bền vững của nháp và việc phân biệt điểm người với AI. App.tsx 150,201,207,223–224 chuyển full-dashboard, my-students, results, my-results và materials về dashboard. Chưa thấy màn độc lập tại các URL này, có thể là đường dẫn tương thích. Kết quả thi có thể xem trong MockExamsPage. Chưa có căn cứ đòi module khóa học riêng ngoài lớp và lịch. Chưa đo responsive hay thao tác bàn phím.
4. **Dữ liệu.** Có 10 migration SQL bổ sung, schema_migrations ghi tên đã áp dụng. migrate.js 75–90 giới hạn một submission/phiếu và cascade theo phiếu. Migration 20260906 dòng 65–75 có unique run/answer và index run. Kiểm tra cascade trên bản sao với dữ liệu giả, FK phương án, phân bố dữ liệu và EXPLAIN trước thêm index. Thiếu baseline nên chưa xác nhận PK/FK toàn hệ, rollback thật hoặc dữ liệu trùng.
5. **Phòng thủ.** auth.middleware.js 18–49 tra tenant hoạt động và so khớp JWT. auth.service.js 60–67 có hạn mặc định 7 ngày. api.ts 11–38 dùng localStorage và dọn phiên khi 401 theo điều kiện. app.js 11–13 lấy origin cấu hình. Nginx chỉ khai báo HTTP 80, chưa biết lớp TLS ngoài. Dùng localhost khi demo, kiểm tra thu hồi phiên sau đổi vai trò, lọc log và cấu hình HTTPS nếu đưa lên mạng. Tách gói phát hành theo BUG-003. Duy trì lockfile và kiểm tra cập nhật trong môi trường cho phép. Không đánh giá khai thác, không khẳng định có xâm nhập.
6. **Hiệu năng.** Chưa đo p95, tải đồng thời, bộ nhớ, dung lượng truyền hay chi phí thật. Ngoài BUG-018, exam.controller.js 30–41 lưu tuần tự, mỗi lần gọi saveAnswer mở giao dịch. Cần đo số câu gửi khi gõ, số giao dịch, bộ nhớ khi mã hóa audio và thời gian chờ hàng đợi. Không dùng kết quả k6 cũ làm kết quả của lần này.
7. **Docker.** Postgres có health pg_isready, API /health kiểm SELECT 1, hai volume và DNS backend trên mạng Compose mặc định. Cổng ngoài qua frontend. Không có build context trong Compose prod. Mẫu local cần baseline, seed giả, cấu hình cổng, quyền ghi uploads và kiểm tra restart. Không yêu cầu dịch vụ CI/CD.
8. **QA.** Chưa thấy bộ E2E trình duyệt hoặc integration dùng DB có assertion trong gói. Có k6, seed-loadtest và kết quả cũ. Không chạy seed để tránh ghi dữ liệu. TEST_PLAN có 20 ca theo phát hiện và 13 ca liên module.
9. **Nghiệp vụ.** routes/index.js 243–270 cho admin, staff, teacher thao tác câu hỏi, admin/staff tạo bộ đề và kỳ thi, admin/teacher chấm và công bố. Kiểm tra quyền theo đối tượng vẫn cần fixture. Nộp bài, duyệt và công bố là ba bước riêng. payos.service.js 142–201 khóa đơn và khoản thu. Cần kiểm chứng tính duy nhất khi callback đến trùng.
10. **AI và đối chiếu khóa luận.** Prompt vstep-4criteria-2026-09-16-v2 có hướng dẫn band, đầu vào đề, số từ, bài làm và schema JSON. Bảng 4.3 PDF trang 101 khớp trọng số thực nghiệm, không nên trình bày là chuẩn chính thức. Trang 93,107 khác về Speaking. Trang 96 mô tả chấm tay không cần AI, trong khi VSTEP tự xếp việc, pending_ai và ai_processing chặn duyệt, ai_failed cho phép chấm tay. Cần thống nhất chế độ trước demo. Mỗi lần gọi giới hạn đầu ra 4096 token, timeout mặc định 120 giây và thử lại một lần khi 429 hoặc 5xx sau 1,5 giây. reserveQuota dùng số mục chuẩn bị trước khi lọc bài trắng. Theo dõi riêng lượt dự trù, lượt gọi thật và usage, không suy chi phí từ số bài.

### Số liệu bảo vệ

aiGradingTrial.service.js 151–179 so các dòng graded có điểm giáo viên với ngưỡng mặc định ±0,5. PDF trang 3 nêu 91,1% trong ±1,0. Hai ngưỡng khác nhau, cần khớp tập cặp và ngưỡng trước khi so. aiGradingExperiment.service.js 804–835 tính chênh lệch, QWK và token/bài. Không dùng tỉ lệ khớp thay Pearson hoặc QWK. Chưa tái lập chỉ số của khóa luận và chưa đo độ lặp lại của model.

## Quyết định phát hành

Chưa sẵn sàng demo trên máy sạch, nghiệm thu hoặc triển khai. Máy có sẵn DB chỉ nên dùng diễn tập sau khi chạy QA-01, QA-04–08 và QA-13. Đề xuất 10 phase, 28 task, 130 giờ gồm 99 giờ theo phát hiện và 31 giờ chuẩn bị, xác minh liên module và bàn giao. Tương đương 16,25 ngày công 8 giờ, dự phòng 20% thành 156 giờ. Giả định lấy được DDL chuẩn, có Docker và môi trường giả lập. Không tính chờ cấp dịch vụ hoặc dựng lại schema từ đầu. Dừng ở đánh giá.
