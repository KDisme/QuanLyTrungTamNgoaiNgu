# TÀI LIỆU TÍCH HỢP CHỨC NĂNG THANH TOÁN HỌC PHÍ ONLINE QUA CỔNG PAYOS

> **Dự án:** Quản Lý Trung Tâm Ngoại Ngữ (Multi-Tenant)  
> **Tính năng:** Học viên thanh toán học phí trực tuyến bằng quét mã VietQR (Ngân hàng / MoMo / ZaloPay / VNPay)  
> **Công nghệ sử dụng:** Node.js, Express, PostgreSQL, React (TypeScript), Vite, `@payos/node` (SDK v2), `qrcode.react`, `ngrok`

---

## MỤC LỤC
1. [Tổng quan & Luồng nghiệp vụ](#1-tổng-quan--luồng-nghiệp-vụ)
2. [Kiến trúc hệ thống & Cơ chế hoạt động](#2-kiến-trúc-hệ-thống--cơ-chế-hoạt-động)
3. [Các bước thực hiện chi tiết](#3-các-bước-thực-hiện-chi-tiết)
   - [Bước 1: Đăng ký & Lấy API Key từ PayOS](#bước-1-đăng-ký--lấy-api-key-từ-payos)
   - [Bước 2: Thiết kế Cơ sở Dữ liệu (Database Migration)](#bước-2-thiết-kế-cơ-sở-dữ-liệu-database-migration)
   - [Bước 3: Xây dựng Backend Service & API](#bước-3-xây-dựng-backend-service--api)
   - [Bước 4: Xây dựng Frontend UI & Hiển thị mã VietQR](#bước-4-xây-dựng-frontend-ui--hiển-thị-mã-vietqr)
   - [Bước 5: Cấu hình Webhook & Ngrok trên môi trường Local](#bước-5-cấu-hình-webhook--ngrok-trên-môi-trường-local)
4. [Các vấn đề kỹ thuật phát sinh & Cách giải quyết](#4-các-vấn-đề-kỹ-thuật-phát-sinh--cách-giải-quyết)
5. [Hướng dẫn Chạy thử & Nghiệm thu](#5-hướng-dẫn-chạy-thử--nghiệm-thu)
6. [Checklist khi triển khai lên Production](#6-checklist-khi-triển-khai-lên-production)

---

## 1. Tổng quan & Luồng nghiệp vụ

### 1.1. Mục tiêu
Cho phép học viên đăng nhập vào hệ thống trung tâm ngoại ngữ, xem các khoản học phí của mình và thanh toán trực tiếp qua ngân hàng hoặc ví điện tử bằng cách quét mã **VietQR chuẩn**. Hệ thống tự động nhận diện giao dịch thành công, cập nhật số tiền đã đóng và chuyển trạng thái học phí sang **"Đã đóng"** ngay tức thì.

### 1.2. Sơ đồ luồng thanh toán (Sequence Flow)

```
[ Học Viên ]            [ Frontend ]            [ Backend ]              [ PayOS ]
     |                       |                       |                       |
     |-- Bấm "Thanh toán" -->|                       |                       |
     |                       |-- POST /create-link ->|                       |
     |                       |                       |-- paymentRequests.create() -->|
     |                       |                       |<-- Trả về qrCode, checkoutUrl -|
     |                       |                       |-- Lưu đơn vào DB (pending) -->|
     |                       |<-- Trả về QR data ----|                       |
     |                       |                       |                       |
     |-- Quét QR trên App ---|                       |                       |
     |   (Ngân hàng / MoMo)  |                       |                       |
     |-- Xác nhận chuyển tiền----------------------------------------------->|
     |                       |                       |                       |
     |                       |                       |                       | (Thành công)
     |                       |                       |<===== Bắn Webhook =====| (Real-time)
     |                       |                       |  HOẶC:                |
     |                       |-- Poll getOrderStatus|-- Hỏi API PayOS ----->|
     |                       |   (mỗi 2.5 giây)      |<-- Báo: PAID ---------|
     |                       |                       |                       |
     |                       |                       |-- Ghi nhận học phí    |
     |                       |                       |   (fee_transactions,  |
     |                       |                       |    fee_collection_item|
     |                       |<-- Trả về: PAID ------|   -> status='paid')   |
     |                       |                       |                       |
     |<-- Hiện Popup xanh ---|                       |                       |
     |    "Thanh toán        |                       |                       |
     |    thành công! 🎉"    |                       |                       |
```

---

## 2. Kiến trúc hệ thống & Cơ chế hoạt động

Hệ thống được thiết kế với cơ chế **Dual Verification (Bảo đảm 2 lớp)**:

1. **Lớp 1 - Webhook Real-time (PayOS -> Backend):**
   * Khi giao dịch hoàn tất, PayOS server tự động gửi một HTTP POST request chứa dữ liệu giao dịch về webhook của backend.
   * Backend xác thực chữ ký số **HMAC SHA256** bằng `PAYOS_CHECKSUM_KEY` để đảm bảo request thực sự đến từ PayOS và không bị sửa đổi.
2. **Lớp 2 - Auto-Sync Polling (Frontend -> Backend -> PayOS API):**
   * Trong lúc popup thanh toán mở, frontend liên tục hỏi backend kiểm tra trạng thái mỗi **2.5 giây**.
   * Backend không chỉ đọc database nội bộ mà còn **chủ động hỏi trực tiếp API PayOS** (`paymentRequests.get(orderCode)`).
   * **Lợi ích vượt trội:** Dù chạy ở môi trường Local chưa bật Webhook, hoặc khi mạng gặp sự cố làm trễ Webhook, giao dịch vẫn được ghi nhận thành công ngay lập tức!
3. **Cơ chế chống thanh toán trùng (Idempotency):**
   * Nếu một đơn hàng đã được cập nhật `status = 'paid'`, các request Webhook gửi lại (retry) hoặc lần polling tiếp theo sẽ bỏ qua bước cộng tiền, tránh cộng trùng học phí.

---

## 3. Các bước thực hiện chi tiết

### Bước 1: Đăng ký & Lấy API Key từ PayOS
1. Đăng ký tài khoản tại [payos.vn](https://payos.vn) và hoàn tất xác thực thông tin.
2. Vào mục **Kênh thanh toán** → Tạo kênh thanh toán mới (ví dụ: *Trung Tâm Ngoại Ngữ*).
3. Liên kết tài khoản ngân hàng thụ hưởng (ví dụ: MBBank).
4. Vào tab **Thông tin kết nối**, sao chép 3 thông số bảo mật:
   * `Client ID`
   * `API Key`
   * `Checksum Key`
5. Cấu hình vào file `backend/.env`:
   ```env
   PAYOS_CLIENT_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
   PAYOS_API_KEY=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
   PAYOS_CHECKSUM_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```

---

### Bước 2: Thiết kế Cơ sở Dữ liệu (Database Migration)

1. **Tạo bảng `payment_orders`** để lưu trữ lịch sử tạo đơn thanh toán:
   * File migration: `backend/src/config/migrations/add_payment_orders.sql`
   ```sql
   CREATE TABLE IF NOT EXISTS payment_orders (
     id                    SERIAL PRIMARY KEY,
     tenant_id             INT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
     fee_item_id           INT NOT NULL REFERENCES fee_collection_items(id) ON DELETE CASCADE,
     student_id            INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     order_code            BIGINT NOT NULL UNIQUE,
     amount                NUMERIC(12, 2) NOT NULL,
     description           VARCHAR(255),
     status                VARCHAR(20) NOT NULL DEFAULT 'pending',
     payos_payment_link_id TEXT,
     checkout_url          TEXT,
     qr_code               TEXT,
     cancel_url            TEXT,
     return_url            TEXT,
     paid_at               TIMESTAMP,
     expired_at            TIMESTAMP,
     created_at            TIMESTAMP NOT NULL DEFAULT NOW(),
     updated_at            TIMESTAMP NOT NULL DEFAULT NOW(),

     CONSTRAINT chk_status CHECK (status IN ('pending', 'paid', 'cancelled', 'expired'))
   );

   CREATE INDEX IF NOT EXISTS idx_payment_orders_tenant   ON payment_orders(tenant_id);
   CREATE INDEX IF NOT EXISTS idx_payment_orders_fee_item ON payment_orders(fee_item_id);
   CREATE INDEX IF NOT EXISTS idx_payment_orders_student  ON payment_orders(student_id);
   ```

2. **Cập nhật ràng buộc phương thức thanh toán** trong bảng `fee_transactions`:
   ```sql
   ALTER TABLE fee_transactions DROP CONSTRAINT IF EXISTS fee_transactions_payment_method_check;
   ALTER TABLE fee_transactions ADD CONSTRAINT fee_transactions_payment_method_check 
     CHECK (payment_method IN ('cash', 'transfer', 'momo', 'zalopay', 'vnpay', 'card', 'online_payos', 'other'));
   ```

---

### Bước 3: Xây dựng Backend Service & API

Cài đặt thư viện PayOS Node.js SDK:
```bash
cd backend
npm install @payos/node
```

#### 1. Xây dựng `payos.service.js` (`backend/src/services/payos.service.js`):
* **Khởi tạo PayOS Client (Lazy Initialization theo SDK v2):**
  ```javascript
  const { PayOS } = require('@payos/node');
  let _payosClient = null;

  function getPayosClient() {
    if (!_payosClient) {
      _payosClient = new PayOS({
        clientId: process.env.PAYOS_CLIENT_ID,
        apiKey: process.env.PAYOS_API_KEY,
        checksumKey: process.env.PAYOS_CHECKSUM_KEY,
      });
    }
    return _payosClient;
  }
  ```
* **Tạo link thanh toán (`createPaymentLink`):**
  * Kiểm tra quyền sở hữu khoản học phí của học viên.
  * Sinh `orderCode` duy nhất (dạng số nguyên).
  * Gọi SDK PayOS v2: `await getPayosClient().paymentRequests.create(payosBody)`.
  * Lưu vào DB bảng `payment_orders`.
* **Đồng bộ & Ghi nhận thanh toán (`_markOrderAsPaid`):**
  * Cập nhật `payment_orders.status = 'paid'`.
  * Tự động gọi `feeService.recordPayment()` với `paymentMethod = 'transfer'` (Chuyển khoản VietQR), cập nhật `fee_collection_items.status = 'paid'`.
* **Kiểm tra trạng thái (`getOrderStatus`):**
  * Nếu đơn đang `pending`, chủ động gọi `getPayosClient().paymentRequests.get(orderCode)`. Nếu PayOS báo `PAID`, lập tức gọi `_markOrderAsPaid()`.
* **Xử lý Webhook (`handleWebhook`):**
  * Xác thực chữ ký số: `await getPayosClient().webhooks.verify(webhookData)`.
  * Nếu hợp lệ và `code === '00'`, gọi `_markOrderAsPaid()`.

#### 2. Xây dựng Controller & Routes:
* `backend/src/controllers/payos.controller.js`: Xử lý `createPaymentLink`, `getOrderStatus`, `handleWebhook`, `getMyOrders`.
* `backend/src/routes/index.js`:
  ```javascript
  // Webhook độc lập (bảo mật bằng Checksum Signature)
  router.post('/payments/webhook', payosCtrl.handleWebhook);
  tenantRouter.post('/payments/webhook', payosCtrl.handleWebhook);

  // Học viên thao tác
  tenantRouter.post('/payments/create-link', authenticate, requireRole('student'), payosCtrl.createPaymentLink);
  tenantRouter.get('/payments/status/:orderCode', authenticate, payosCtrl.getOrderStatus);
  tenantRouter.get('/payments/my-orders', authenticate, requireRole('student'), payosCtrl.getMyOrders);
  ```

---

### Bước 4: Xây dựng Frontend UI & Hiển thị mã VietQR

Cài đặt thư viện vẽ mã QR trên React:
```bash
cd frontend
npm install qrcode.react
```

#### 1. Cấu hình API Client (`frontend/src/api.ts`):
```typescript
export const payosApi = {
  createPaymentLink: (feeItemId: number) =>
    api.post('/payments/create-link', { feeItemId }),
  getOrderStatus: (orderCode: number) =>
    api.get(`/payments/status/${orderCode}`),
  getMyOrders: (feeItemId?: number) =>
    api.get('/payments/my-orders', { params: feeItemId ? { feeItemId } : undefined }),
};
```

#### 2. Giao diện trang học phí (`StudentFeesPage.tsx`):
* **Nút bấm:** Tại bảng danh sách học phí chưa đóng, hiển thị nút `[Thanh toán online]`.
* **Modal hiển thị mã QR:**
  * Dùng `QRCodeSVG` từ thư viện `qrcode.react` để hiển thị chuỗi VietQR:
    ```tsx
    <QRCodeSVG value={order.qrCode} size={210} level="M" includeMargin={true} />
    ```
  * Hiển thị số tiền rõ ràng, kèm nút mở trang thanh toán trực tiếp `Mở trang thanh toán PayOS ↗`.
* **Cơ chế Polling thông minh:**
  * Kiểm tra ngay khi mở modal.
  * Tự động hỏi trạng thái mỗi **2.5 giây**.
  * Khi nhận được kết quả `paid`:
    * Chuyển modal sang màn hình xanh ✅ **"Thanh toán thành công!"**.
    * Bắn thông báo Toast: `Thanh toán thành công! 🎉`.
    * Tự động đóng modal sau 2 giây và gọi `loadFees()` để chuyển khoản học phí sang bảng **"Đã thanh toán"**.

#### 3. Trang kết quả điều hướng (`PaymentResultPage.tsx`):
* Đường dẫn: `/:tenantSlug/student/payment/result?orderCode=...&status=PAID`
* Trang hiển thị kết quả chính thức khi học viên thanh toán trực tiếp trên trang thanh toán của PayOS và được redirect quay về hệ thống.

---

### Bước 5: Cấu hình Webhook & Ngrok trên môi trường Local

Do PayOS server nằm trên internet không thể gửi Webhook về `localhost:3001`, Ngrok được sử dụng để tạo đường hầm HTTPS an toàn:

1. Đăng ký tài khoản tại [ngrok.com](https://ngrok.com) và lấy **AuthToken**.
2. Nhận tên miền tĩnh miễn phí (Static Dev Domain) tại [dashboard.ngrok.com/domains](https://dashboard.ngrok.com/domains) (ví dụ: `expel-prankish-snugness.ngrok-free.dev`).
3. Kích hoạt token trên máy:
   ```powershell
   npx ngrok config add-authtoken <TOKEN_CỦA_BẠN>
   ```
4. Chạy Ngrok trỏ vào port 3001:
   ```powershell
   npx ngrok http 3001 --url=expel-prankish-snugness.ngrok-free.dev
   ```
5. Đăng nhập [my.payos.vn](https://my.payos.vn) → Kênh thanh toán → Cài đặt **Webhook URL**:
   ```text
   https://expel-prankish-snugness.ngrok-free.dev/api/english-ocean/payments/webhook
   ```
   *(hoặc link chung: `https://expel-prankish-snugness.ngrok-free.dev/api/payments/webhook`)*
6. Bấm **Xác nhận Webhook**. PayOS sẽ test và tích xanh thông báo kích hoạt thành công.

---

## 4. Các vấn đề kỹ thuật phát sinh & Cách giải quyết

Trong quá trình triển khai, đã phát hiện và xử lý triệt để 3 vấn đề kỹ thuật quan trọng sau:

| STT | Vấn đề / Lỗi | Nguyên nhân | Cách khắc phục |
|---|---|---|---|
| **1** | `getPayosClient().createPaymentLink is not a function` | Gói `@payos/node` cài đặt là phiên bản mới nhất **v2.0.5**. SDK v2 đã thay đổi hoàn toàn cách gọi: nhận options object `{ clientId, apiKey, checksumKey }` và gom hàm vào resource `paymentRequests.create()`. | Đã tái cấu trúc lại `payos.service.js` theo chuẩn SDK v2: dùng `new PayOS({ ... })`, `paymentRequests.create()`, `webhooks.verify()`. |
| **2** | Mã QR không hiển thị (Icon ảnh bị vỡ) | Thuộc tính `qrCode` mà PayOS trả về là **chuỗi định dạng văn bản VietQR (chuỗi chuẩn EMVCo)** dạng `000201010212...` chứ không phải đường dẫn file ảnh. Thẻ `<img src={...} />` không đọc được. | Cài đặt thư viện **`qrcode.react`** và dùng component `<QRCodeSVG value={order.qrCode} />` để trực tiếp vẽ mã QR từ chuỗi văn bản trên trình duyệt. |
| **3** | Chuyển tiền thành công trên MoMo nhưng modal vẫn đếm ngược và học phí chưa đổi sang "Đã đóng" | 1. Localhost chưa có kết nối Webhook từ PayOS.<br>2. Backend chỉ check DB thụ động, chưa chủ động hỏi PayOS API.<br>3. Bảng `fee_transactions` có ràng buộc kiểm tra chỉ nhận `cash`, `transfer`, `momo`... nhưng code cũ gửi `online_payos` gây lỗi SQL ngầm. | 1. Mở rộng ràng buộc SQL cho bảng `fee_transactions`.<br>2. Lưu phương thức thanh toán là `transfer` (Chuyển khoản VietQR).<br>3. Bổ sung cơ chế **Auto-Sync Polling** trong `getOrderStatus` để tự động hỏi PayOS API mỗi 2.5s. |

---

## 5. Hướng dẫn Chạy thử & Nghiệm thu

### Khởi động dự án
1. **Terminal 1 (Backend):**
   ```powershell
   cd backend
   npm run dev
   ```
2. **Terminal 2 (Frontend):**
   ```powershell
   cd frontend
   npm run dev
   ```
3. **Terminal 3 (Ngrok - nếu muốn test Webhook):**
   ```powershell
   npx ngrok http 3001 --url=expel-prankish-snugness.ngrok-free.dev
   ```

### Quy trình kiểm thử
1. Đăng nhập tài khoản Học viên → Vào trang **Học phí của tôi**.
2. Tìm khoản học phí chưa thanh toán → Bấm **Thanh toán online**.
3. Popup hiển thị mã QR cùng số tiền chính xác.
4. Mở ứng dụng ngân hàng hoặc MoMo → Quét mã QR và chuyển khoản.
5. Sau 1–2 giây:
   * Popup hiển thị biểu tượng xanh ✅ **Thanh toán thành công!**.
   * Thông báo toast góc màn hình xuất hiện.
   * Popup tự đóng và dòng học phí chuyển sang trạng thái **Đã đóng** (khoản học phí chuyển sang bảng *Đã thanh toán*).
6. Đăng nhập tài khoản Quản trị / Kế toán: Khoản thu được ghi nhận đã thu tiền đầy đủ qua hình thức Chuyển khoản PayOS.

---

## 6. Checklist khi triển khai lên Production

Khi đưa hệ thống lên máy chủ chính thức (Production Server / VPS), thực hiện theo các bước sau:

1. [ ] **Tắt Ngrok:** Không cần chạy lệnh Ngrok trên server.
2. [ ] **Cập nhật Webhook URL trên PayOS:** Đổi URL trên [my.payos.vn](https://my.payos.vn) thành domain chính thức có SSL:
   ```text
   https://api.yourdomain.com/api/payments/webhook
   ```
3. [ ] **Cấu hình file `.env` trên Server Production:**
   * `FRONTEND_URL=https://app.yourdomain.com` *(Bắt buộc để redirect sau thanh toán và cấp phép CORS)*.
   * `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`.
   * Cập nhật thông tin kết nối PostgreSQL thật.
4. [ ] **Chạy Database Migration:** Đảm bảo bảng `payment_orders` và ràng buộc `fee_transactions` đã được thực thi trên database production.
5. [ ] **Chứng chỉ SSL:** Đảm bảo backend production chạy qua giao thức `https://` hợp lệ.
