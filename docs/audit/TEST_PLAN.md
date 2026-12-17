> Mốc trước sửa. Những thông tin về lỗi và điều kiện chạy phía dưới là lịch sử. Đọc [FINAL_REPORT.md](FINAL_REPORT.md) và [PROGRESS.md](PROGRESS.md) để biết trạng thái sau kiểm thử.

# Kế hoạch QA và diễn tập

## Đã chạy

Node 24.24.0 · node --test trong backend đạt 4/4 gồm 3 assertion test về làm tròn, Writing, Speaking và overall, cùng một script IRT không có assertion. node test-irt.js chạy riêng, không cộng lần hai. node --check trên 66 JS backend không báo lỗi. Hai phép thử bổ sung mô tả trong AUDIT_REPORT. Chưa chạy những ca nghiệm thu dưới đây.

## Điều kiện

Dùng database và volume mới có tiền tố riêng, dữ liệu giả, mail, PayOS, Google và Gemini giả lập. Cố định đồng hồ và dữ liệu đầu vào. Không gửi bản ghi thật. Mỗi ca lưu phiên bản, mã vai trò giả, request ID, kết quả mong đợi và thực tế đã che, thời gian, ảnh khi phù hợp. Đánh dấu PASS, FAIL hoặc BLOCKED. Lỗi cần tái hiện trước sửa và chạy lại sau sửa.

## Ca theo phát hiện

- [ ] **TC-1 · BUG-001** — Chạy docker compose up --build từ gốc ZIP sạch. Dựng trên máy không có image dự án, vào /health và tải lại trang con. Đạt khi một lệnh dựng cả hai image từ mã nguồn.

- [ ] **TC-2 · BUG-002** — PostgreSQL trống. Dựng volume mới rồi restart hai lần, đối chiếu bảng, FK, tài khoản mẫu và dữ liệu giữ nguyên. Đạt khi khởi tạo đủ fk trước khi api listen.

- [ ] **TC-3 · BUG-003** — Chia sẻ nguyên ZIP. Kiểm kê bản xuất, không có .env thật, lịch sử Git hay media cá nhân, vẫn khởi động bằng cấu hình demo. Đạt khi chỉ có mẫu cấu hình và dữ liệu giả.

- [ ] **TC-4 · BUG-004** — Ghi âm xong rồi thoát trước nộp hoặc tải lên đến sau hạn. Ghi 10 giây, thoát và vào lại, nghe đủ. Mô phỏng mạng chậm sát hạn, kiểm tra bản cuối đã xác nhận. Đạt khi nghe lại đúng bản đã lưu hoặc nhận cảnh báo chưa lưu.

- [ ] **TC-5 · BUG-005** — Mở bài AI đã chấm rồi bấm Lưu khi tiêu chí giáo viên còn trống. Bỏ trống một tiêu chí, gửi danh sách rỗng, sau đó chấm 0 có chủ đích. Hai ca đầu không đổi trạng thái, ca cuối lưu được khi đủ phần. Đạt khi chỉ duyệt khi đã xác nhận đủ phần bắt buộc hoặc ghi rõ lý do ngoại lệ.

- [ ] **TC-6 · BUG-006** — Duyệt rồi mở lại và thay một tiêu chí Writing. Lưu, tải lại, sửa TF về 10 với ba mục 0 và kiểm tra kết quả 5 cả API lẫn UI. Đạt khi cùng bộ tiêu chí luôn cho cùng điểm.

- [ ] **TC-7 · BUG-007** — Duyệt lần đầu với điểm khác AI rồi mở lại. AI 6, giáo viên 8, sửa tiếp 7. Mở lịch sử thấy đúng từng nguồn, không gắn điểm người cho AI. Đạt khi điểm ai và điểm duyệt tách rõ, tra được phiên bản.

- [ ] **TC-8 · BUG-008** — JSON hợp lệ nhưng danh sách rỗng hoặc thiếu mã. Giả lập thiếu, trùng, sai mã, ngoài miền và bài trắng. Chỉ dữ liệu hợp lệ hoặc nhánh trắng có chủ đích được chấm. Đạt khi tách phản hồi lỗi khỏi bài bỏ trắng hợp lệ.

- [ ] **TC-9 · BUG-009** — Nộp VSTEP có audio và dịch vụ hoạt động. Mock provider ghi loại input. Chế độ khóa luận không gửi audio, giáo viên vẫn chấm đủ ba phần. Đạt khi chốt rõ phạm vi với nhóm, demo đúng tài liệu.

- [ ] **TC-10 · BUG-010** — Tiến trình dừng giữa chấm và khởi động lại sau 1 phút. Dừng worker phút 1, khởi động lại, tăng đồng hồ qua hạn. Một kết quả duy nhất, job sống không bị nhận lại. Đạt khi tự phục hồi an toàn khi hết hạn giữ việc.

- [ ] **TC-11 · BUG-011** — Một truy vấn đếm thất bại. Mock thiếu dữ liệu, lỗi và có 2 bài. Hiển thị lần lượt 0, không khả dụng và 2. Đạt khi phân biệt chưa tải được và 0 thật.

- [ ] **TC-12 · BUG-012** — Đã lưu nội dung rồi xóa hết và tải lại trước nộp. Gõ, đợi lưu, xóa, đợi lưu, tải lại. Không xuất hiện nội dung cũ. Đạt khi bản nháp phục hồi rỗng.

- [ ] **TC-13 · BUG-013** — Upload recording bị reject. Mock lỗi ở file thứ hai. Nút ghi mở lại, thử lại không làm mất file thứ nhất. Đạt khi giữ blob và cho thử lại hoặc thu lại.

- [ ] **TC-14 · BUG-014** — Kỹ năng có score10 bằng null. Thử null, thiếu khóa, chuỗi trắng, 0, 10 và ngoài miền. 0 và ba điểm 8 vẫn trả 6. Đạt khi chưa đủ điểm thì chưa có overall.

- [ ] **TC-15 · BUG-015** — Sửa câu và bỏ một lựa chọn. Sửa câu chưa thi và đã thi, đối chiếu đáp án cũ và rollback khi có lỗi. Đạt khi bảo toàn phương án đã được chọn.

- [ ] **TC-16 · BUG-016** — Chấm lại nhiều mục chậm hoặc có bài đợi trước. Giả lập hai lượt 100 giây. Kiểm tra nhận mã sớm, không nhân đôi và thấy kết quả cuối. Đạt khi theo dõi tiến độ sau khi nhận job.

- [ ] **TC-17 · BUG-017** — PORT nội bộ khác 3001. Đổi cổng host, kiểm tra API, SSE, uploads, health qua proxy. Đạt khi health và api cùng đích.

- [ ] **TC-18 · BUG-018** — Xem trước và sinh lịch dài. So 10 và 100 buổi cùng phòng và giáo viên, đối chiếu từng xung đột, p95 và rollback. Đạt khi đo được chi phí và giữ nguyên danh sách xung đột.

- [ ] **TC-19 · BUG-019** — Không đặt model ở cả hai môi trường. So sánh config khi thiếu và khi có override, không gọi provider. Đạt khi có thể tái lập cùng cấu hình.

- [ ] **TC-20 · BUG-020** — Dùng kết quả tải làm điều kiện nghiệm thu. Chạy fixture nhanh và chậm trên hệ cô lập, ca vượt ngưỡng phải báo thất bại. Đạt khi có tiêu chí cho độ trễ và tỉ lệ lỗi.

## Hồi quy liên module

- [ ] **QA-01** — Hai tenant giả, mỗi bên có admin, staff, giáo viên, học viên và một tài khoản đa vai trò. Đăng nhập, đổi hồ sơ, thử chức năng theo bảng quyền, hết phiên và đăng xuất. Đúng portal, dữ liệu tách biệt, không cấp quyền duyệt cho staff.

- [ ] **QA-02** — Admin tạo chi nhánh và phòng, staff tạo giáo viên, học viên, lớp còn một chỗ. Hai người đăng ký cùng lúc khi không cho vượt sĩ số. Chỉ một thành công, danh sách và hồ sơ khớp. Thử sửa, hủy, khôi phục trên bản sao.

- [ ] **QA-03** — Tạo mẫu tuần qua cuối tháng, trùng giáo viên hoặc phòng, đổi giờ và điểm danh hai lần. Cảnh báo đúng buổi, không nhân bản, lịch sử và báo cáo học viên khớp. So UTC với giờ Việt Nam.

- [ ] **QA-04** — Tạo câu đơn, nhóm audio và phương án, tìm kiếm tiếng Việt, thử trang đầu/cuối, trang 0, limit âm. Lắp bộ TOEIC và VSTEP, phân lớp. Không lỗi 500, không mất phương án lịch sử. Đối chiếu số câu theo cấu hình từng đề.

- [ ] **QA-05** — Làm bài, lưu rồi reload, ngắt mạng, từ chối mic, nộp đôi và tự nộp cùng hạn. So sánh DB trước và sau. Một lần thi kết thúc, không ghi đè sau hạn, phản hồi rõ phần chưa lưu. Kiểm tra TOEIC đúng/sai/bỏ trống theo tổng điểm câu đã cấu hình.

- [ ] **QA-06** — Provider giả trả JSON đúng, sai, 429, 500, timeout và hết quota. Theo dõi runId, số lượt và usage. Không công bố nháp, retry có hạn, khi lỗi giáo viên chấm được và học viên chỉ thấy kết quả được phép sau công bố.

- [ ] **QA-07** — Tạo Listening 8, Reading 6, Writing T1 5 và T2 8, Speaking 6/7/8. Writing 7, Speaking 7, overall 7. Sửa T2 thành 5 thì Writing 5 và overall 6,5. Kiểm tra phản hồi, người chấm, thời gian và bản nháp trước/sau công bố.

- [ ] **QA-08** — Dùng 3 cặp AI/GV 6/6, 7/6, 5/7 và một dòng thiếu GV. n=3, MAE=1, sai lệch trung bình −0,33. Khớp ±0,5 là 33,3%, ±1 là 66,7%. Đối chiếu số bài đang chờ bằng SQL độc lập, gồm cả lỗi truy vấn và tập rỗng.

- [ ] **QA-09** — Tạo ngân hàng bài tập, giao hai lớp, thử hạn nộp và nộp lại. Kiểm tra quy tắc cho phép nộp trễ, một submission hiện hành mỗi phiếu. Phiên adaptive ghi nhận đủ câu, không lặp câu ngoài thiết kế, điểm sau chấm trùng giao diện.

- [ ] **QA-10** — Tạo mẫu phí, mở đợt, thu một phần và kiểm tra số dư. Giả lập webhook và polling cùng thanh toán. Chỉ ghi nhận một giao dịch, tổng tiền khớp sau hủy. Kiểm tra thu chi khi đổi tháng. Không phát sinh tiền thật.

- [ ] **QA-11** — Tại 360/768/1366 px, dùng Tab, Enter, Escape và đọc nhãn input. Kiểm tra modal, bảng, loading, empty, lỗi, nút gửi kép. Mở hai tab nhận SSE, reconnect và đăng xuất. Không lặp thông báo, không còn kết nối sau rời trang. Kiểm tra log đã che và origin demo.

- [ ] **QA-12** — Máy cô lập Node 20 và PostgreSQL 17, npm ci mỗi thư mục, lint hai bên, build FE và npm test BE. Chạy integration với schema mới và bản sao nâng cấp, gây lỗi giữa giao dịch. Không lỗi build, dữ liệu rollback đầy đủ, ghi số test và phiên bản.

- [ ] **QA-13** — Máy mới chỉ có Docker Compose và cấu hình demo. Chạy docker compose up --build sau Phase 1, kiểm tra health, deep link, login và upload. Restart, xác nhận bản ghi và tệp còn nguyên. Khôi phục sang volume khác, so số hàng và hash media giả. Không cần CI/CD.

## Trình tự bảo vệ

QA-13 → QA-01 → QA-02 → QA-04 → QA-05 → QA-06 → QA-07 → QA-08. Chuẩn bị trước một bài đã chấm bằng dữ liệu giả và một bài chưa duyệt. Khi mất mạng, nói rõ đâu là kết quả lưu trước và trình diễn nhánh thủ công. Không gọi lại AI nhiều lần. Chỉ ký nghiệm thu sau khi có log và biên bản của cả các ca hồi quy khác.


## BUG-026 · Đồng hồ thi thử · 12/12/2026

Chạy npm test ở backend, sau đó qa/regression.js và qa/browser.py theo backend/qa/README.md trên DB thử riêng. Xác minh cùng ID, thời gian giảm khi tải lại và thoát, chuyển sớm không cấp giờ lần hai, không quay về Listening, xử lý mốc hết giờ, cấu hình riêng, đề rút gọn và hạn đóng kỳ thi.


## BUG-027 · Tiếp tục bài thi · 12/12/2026

Lượt mới qua kiểm tra thiết bị. Tải lại Writing, thoát và mở lại. Chọn đáp án Reading Part 3, thoát và vào lại. Kiểm tra đúng Part, đáp án, thời gian giảm và không hiện bước Nhận đề.
