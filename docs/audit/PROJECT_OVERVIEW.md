> Mốc trước sửa. Những thông tin về lỗi và điều kiện chạy phía dưới là lịch sử. Đọc [FINAL_REPORT.md](FINAL_REPORT.md) và [PROGRESS.md](PROGRESS.md) để biết trạng thái sau kiểm thử.

# Hệ thống quản lý trung tâm ngoại ngữ và luyện thi

Bản QuanLyTrungTamNgoaiNgu(1).zip ngày đánh giá 12/12/2026. Đường dẫn tương đối tính từ QuanLyTrungTamNgoaiNgu/. Đối chiếu PDF KLTN_NguyenHoangKhanhDuy_HuynhVanQuan.pdf 172 trang, dùng số trang vật lý. Đây là mô tả theo mã, chưa phải kết quả chạy.

## Kiến trúc và phiên bản

Trình duyệt chạy React 18.3.1, Router 6.30.3, React Query 5.100.10 và Axios 1.16.0. TypeScript 5.9.3 và Vite 5.4.21 tạo dist. Nginx 1.27 phục vụ SPA, chuyển /api, /uploads và /health tới backend:3001. Dev dùng Vite proxy. Axios dùng /api và ngữ cảnh tenant. App.tsx chọn portal, roleConfig điều khiển menu.

Node 20 Alpine theo Dockerfile, Express 4.22.2, pg 8.20.0, JWT 9.0.3 và bcryptjs 2.4.3 theo lockfile. server.js chạy migration, khôi phục job, mở HTTP và định kỳ xử lý quá hạn. app.js lắp middleware, routes/index.js điều phối controller → service → SQL trực tiếp trên PostgreSQL 17 Alpine. Pool tối đa 20 kết nối. Tệp tải lên ở volume backend_uploads, DB ở postgres_data. SSE đẩy thông báo qua kết nối dài.

## Luồng theo vai trò

| Người dùng | Thao tác và điểm ghi |
|---|---|
| Khách | Landing → đăng ký, gửi OTP qua email → xác minh → tạo tenant, user admin và role. Đăng nhập qua portal hoặc theo slug, có tích hợp Google. |
| Admin | Quản lý chi nhánh, phòng, thành viên và vai trò, lớp, thu chi, đề, dashboard, duyệt và công bố. |
| Staff | Quản lý hồ sơ và lớp, lịch, mẫu phí, đợt thu, câu hỏi, bộ đề và kỳ thi. Route duyệt và công bố dành cho admin/teacher. |
| Teacher | Phụ trách lớp, điểm danh, ngân hàng câu hỏi, giao và chấm bài, xem bài thi theo phân công, sửa nhận xét, duyệt và công bố. |
| Student | Xem lịch, điểm danh và học phí cá nhân, làm bài tập, luyện thi, làm bài thử và xem kết quả theo điều kiện công bố. |

Một tài khoản có thể có nhiều vai trò. README mục 3 mô tả ưu tiên portal. Cần kiểm tra riêng quyền giao diện và quyền API. Danh mục route và vai trò khai báo nằm trong AUDIT_COVERAGE.

## Nghiệp vụ và liên kết dữ liệu

- Người dùng → roles và hồ sơ chuyên biệt → class_students và phân công giáo viên. Thêm học viên khóa dòng classes trước kiểm sĩ số. Lịch tuần sinh sessions theo ngày, kiểm tra phòng và giáo viên, ghi schedules và lịch sử đổi lịch. AttendanceController xác minh thành viên trước ghi điểm danh.
- Mẫu học phí → đợt thu → khoản phải thu → giao dịch và số dư. Học viên tạo link PayOS. Webhook và polling dùng khóa đơn khi xác nhận. Chi phí đi vào thống kê thu chi.
- Ngân hàng bài tập → assignment, câu hỏi và lớp → phiếu học viên → submission → điểm và phản hồi. Luồng thích ứng dùng dịch vụ IRT chọn câu, cập nhật năng lực và kết thúc phiên.
- Ngân hàng thi và nhóm câu → exam_sets → mock_exams → mock_exam_students → student_exam_attempts → student_exam_answers. Học viên bắt đầu, lưu nháp và nộp. TOEIC LR cộng điểm khách quan. VSTEP Nghe/Đọc tính tỉ lệ đúng nhân 10 rồi làm tròn 0,5. Khi có phần chấm tay, trạng thái chuyển submitted.
- Với VSTEP, sau commit dịch vụ xếp việc tự động. Gemini nhận nội dung từng câu, trả JSON. exam_grading_runs lưu phiên bản prompt, rubric, kết quả và người duyệt. exam_answer_gradings lưu chi tiết. Teacher/Admin mở bản nháp, điều chỉnh, lưu reviewed và công bố published. Khi AI thất bại giao diện có lựa chọn chấm thủ công. Lịch sử có liên kết supersedes_run_id.
- Writing dùng TF/OR/VO/GR lần lượt 50/10/15/25%, Task 1 và 2 theo 1/3 và 2/3. Speaking trung bình các mục được chấm. Overall trung bình bốn kỹ năng, làm tròn nửa điểm. Không suy diễn quy đổi chứng chỉ từ điểm luyện tập.
- Trial nhập bảng tính, so điểm AI và giáo viên. Experiment so nhiều cấu hình, mức lệch, QWK và token. Dashboard tổng hợp dữ liệu theo người dùng. Thông báo và nhật ký là các luồng hỗ trợ.

## Cài đặt được mô tả trong dự án

README yêu cầu nạp db0709.sql trước khi chạy. Với bản sao thử nghiệm đã có schema đúng, cấu hình biến môi trường theo mẫu, chạy npm ci riêng mỗi thư mục, backend npm start hoặc npm run dev, frontend npm run dev. Lệnh npm run build tạo bản web. Các bước trên chưa được xác nhận trên máy sạch.

docker-compose.prod.yml dùng image dựng trước, PostgreSQL healthy → backend healthy → frontend cổng host mặc định 80. Có thể kiểm cấu hình với docker compose -f docker-compose.prod.yml config --quiet khi đã cấp biến. DEPLOYMENT.md, ReportCICD.md và hai workflow mô tả thêm quy trình phát hành. Kế hoạch chạy local không yêu cầu pipeline hay server ngoài. Các API bên thứ ba vẫn cần cấu hình, kết nối và hạn mức khi chạy thật.
