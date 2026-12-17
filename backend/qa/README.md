# Hồi quy cô lập

Chạy trên bản sao không có .env thực, Node 20 và PostgreSQL 17. Cài npm ci trong mỗi thư mục. Chạy npm run lint và npm test ở cả hai nơi, thêm npm run build trong frontend. Test frontend so với module tính điểm backend nên giữ cấu trúc thư mục của ZIP.

## API và dữ liệu

- Tạo một database mới, trống, có tên qa_center_ theo sau là các chữ số duy nhất trên PostgreSQL thử tại 127.0.0.1. Tài khoản thử phải có quyền tạo schema và extension uuid-ossp. Đặt DB_HOST=127.0.0.1, DB_NAME, DB_PORT, DB_USER và nếu cần DB_PASSWORD trong môi trường. Không dùng database thật.
- Nếu chạy tiếp UI, cấp QA_EPHEMERAL_PASSWORD riêng cho lần chạy bằng một giá trị ngẫu nhiên trong môi trường, giữ cùng biến cho Playwright và không ghi vào Git. Để trống biến này nếu chỉ chạy API.
- Từ backend chạy `node qa/regression.js`. Script từ chối DB sai tên, khác host hoặc public đã có bảng. Nó tạo dữ liệu giả và tệp WAV trong bản sao thử, không xóa DB khi kết thúc. Mỗi lần chạy lại dùng một DB trống khác. Các dòng 429, 503 và SIMULATED_COUNT_ERROR là ca âm chủ ý. Kiểm tra exit code và các dòng PASS.

## Chromium

Dùng chính DB trên ngay sau regression.js. Khởi động backend bằng npm start với JWT_SECRET thử riêng, PORT=3001 và không cấp khóa dịch vụ thật, không đặt LOCAL_KEYS_DIR. Cho frontend chạy npm run dev -- --host 127.0.0.1 --strictPort tại cổng 5173. Máy QA cần Python Playwright và Chromium, có thể đặt CHROMIUM_PATH nếu dùng trình duyệt cài sẵn.

Từ backend chạy `python qa/browser.py`. Script đăng nhập bốn vai trò, kiểm tra chiều rộng dashboard, thực hiện duyệt và công bố, kiểm chứng điểm học viên, thử lưu nháp rỗng và giả lập lỗi tải microphone rồi thử lại. Script dùng thiết bị ảo và thay đổi trạng thái bài QA. Cần bộ dữ liệu QA mới để chạy lại. Không dùng script trên hệ thống khác.
