# Hướng Dẫn Setup CI/CD & Gắn Vào Server

Tài liệu này hướng dẫn từng bước để có thể thiết lập toàn bộ pipeline CI/CD và kết nối với server production hiện tại của dự án.

---

## 1. Tổng Quan Hệ Thống

### CI/CD hoạt động như thế nào?

Khi bạn **merge Pull Request vào nhánh `production`**, GitHub Actions sẽ tự động:

```
[1] Build Docker images cho backend và frontend
        ↓
[2] Push images lên Docker Hub
        ↓
[3] SSH vào server, kéo image mới về, chạy migration database
        ↓
[4] Health check — nếu thất bại thì tự rollback về phiên bản cũ
        ↓
[5] Gửi thông báo kết quả qua Telegram
```

### Hạ tầng hiện tại

| Thành phần | Giá trị |
|---|---|
| Server (VPS) | `160.25.166.147` |
| SSH user | `root` |
| Thư mục deploy | `/opt/quanly-trungtam` |
| URL public | `http://160.25.166.147` |
| Docker Hub | `kdisme/quanly-backend`, `kdisme/quanly-frontend` |
| Trigger branch | `production` |

### Git Flow

```
feature/xyz  →  dev  →  (PR) → production  →  🚀 Auto Deploy
```

Không bao giờ push thẳng vào `production`. Luôn tạo PR để pipeline chạy đúng.

---

## 2. Điều Kiện Tiên Quyết

Trước khi bắt đầu, đảm bảo bạn có:

- [ ] Tài khoản **GitHub** và đã được thêm vào repo với quyền **Admin** hoặc **Maintainer**
- [ ] Tài khoản **Docker Hub** (hoặc dùng chung tài khoản `kdisme`, cần xin access token)
- [ ] Đã cài **Git** trên máy local
- [ ] Đã có **SSH client** (Git Bash, WSL, PowerShell, Terminal)
- [ ] Biết địa chỉ server và có **mật khẩu root** hoặc key SSH sẵn để SSH lần đầu

---

## 3. Các Bước Setup

### Bước 1 — Lấy Access Token Docker Hub

> Bỏ qua bước này nếu đã có token của tài khoản `kdisme`.

1. Đăng nhập vào [hub.docker.com](https://hub.docker.com) với tài khoản `kdisme`.
2. Vào **Account Settings → Security → Personal access tokens → Generate new token**.
3. Đặt tên (vd: `github-actions`), chọn quyền **Read & Write**.
4. Copy token — chỉ hiển thị **một lần duy nhất**, lưu lại ngay.

---

### Bước 2 — Tạo SSH Key Để GitHub Actions SSH Vào Server

Mục đích: GitHub Actions cần SSH vào server để deploy. Ta tạo 1 cặp key riêng cho việc này.

**Trên Git Bash / WSL / macOS / Linux:**

```bash
# Tạo key (nhấn Enter 3 lần, không đặt passphrase)
ssh-keygen -t ed25519 -C "github-actions-quanly" -f ~/.ssh/quanly_github_actions
```

**Trên Windows PowerShell:**

```powershell
ssh-keygen -t ed25519 -C "github-actions-quanly" -f "$env:USERPROFILE\.ssh\quanly_github_actions"
```

Sau khi tạo xong, bạn sẽ có 2 file:
- `quanly_github_actions` — **private key** (dùng cho GitHub Secret)
- `quanly_github_actions.pub` — **public key** (cần đưa lên server)

---

### Bước 3 — Đưa Public Key Lên Server

Cách này cho phép GitHub Actions SSH vào server mà không cần mật khẩu.

**Cách 1 — Tự động (nếu bạn đang dùng Linux/macOS/WSL):**

```bash
ssh-copy-id -i ~/.ssh/quanly_github_actions.pub root@160.25.166.147
# Nhập mật khẩu root của server khi được hỏi
```

**Cách 2 — Thủ công (Windows hoặc nếu cách 1 không có lệnh `ssh-copy-id`):**

```bash
# Bước 2a: In nội dung public key ra
cat ~/.ssh/quanly_github_actions.pub
# (Windows PowerShell): Get-Content "$env:USERPROFILE\.ssh\quanly_github_actions.pub"

# Bước 2b: SSH vào server bằng mật khẩu
ssh root@160.25.166.147

# Bước 2c: Chạy trên server, paste nội dung public key vào
echo "PASTE_TOÀN_BỘ_NỘI_DUNG_PUBLIC_KEY_VÀO_ĐÂY" >> /root/.ssh/authorized_keys
chmod 600 /root/.ssh/authorized_keys
exit
```

**Kiểm tra SSH bằng key (phải vào được mà không cần nhập mật khẩu):**

```bash
ssh -i ~/.ssh/quanly_github_actions root@160.25.166.147
```

Nếu vào được → bước này thành công. Gõ `exit` để thoát.

---

### Bước 4 — Thêm GitHub Secrets

Secrets là nơi lưu thông tin nhạy cảm để GitHub Actions dùng khi chạy pipeline.

**Vào:** GitHub repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**

Thêm lần lượt từng secret sau:

| Tên Secret | Giá trị cần điền | Lấy ở đâu |
|---|---|---|
| `DOCKERHUB_USERNAME` | `kdisme` | Cố định |
| `DOCKERHUB_TOKEN` | *(token Docker Hub)* | Bước 1 |
| `SERVER_HOST` | `160.25.166.147` | Cố định |
| `SERVER_USER` | `root` | Cố định |
| `SERVER_PORT` | `22` | Cố định |
| `SERVER_SSH_KEY` | *(toàn bộ nội dung private key)* | Xem hướng dẫn bên dưới |
| `POSTGRES_PASSWORD` | *(mật khẩu database mạnh)* | Tự tạo — xem gợi ý bên dưới |
| `JWT_SECRET` | *(chuỗi bí mật cho JWT)* | Tự tạo — xem gợi ý bên dưới |
| `TELEGRAM_BOT_TOKEN` | *(token bot Telegram)* | Bước 5 (nếu muốn nhận thông báo) |
| `TELEGRAM_CHAT_ID` | *(chat ID Telegram của bạn)* | Bước 5 (nếu muốn nhận thông báo) |

**Cách lấy nội dung private key để điền vào `SERVER_SSH_KEY`:**

```bash
# Linux/macOS/WSL/Git Bash
cat ~/.ssh/quanly_github_actions
```

```powershell
# Windows PowerShell
Get-Content "$env:USERPROFILE\.ssh\quanly_github_actions" -Raw
```

Copy **toàn bộ** nội dung, bao gồm cả 2 dòng đầu và cuối:
```
-----BEGIN OPENSSH PRIVATE KEY-----
...
-----END OPENSSH PRIVATE KEY-----
```

**Cách tạo `POSTGRES_PASSWORD` và `JWT_SECRET` ngẫu nhiên:**

```bash
# Chạy trên Linux/macOS/WSL
openssl rand -hex 16   # dùng cho POSTGRES_PASSWORD
openssl rand -hex 32   # dùng cho JWT_SECRET
```

> ⚠️ **Quan trọng:** Sau khi đặt `POSTGRES_PASSWORD` lần đầu và database đã có dữ liệu, **không được đổi** secret này. Nếu đổi, database sẽ không kết nối được vì mật khẩu không khớp với volume cũ.

---

### Bước 5 — Tạo Telegram Bot Để Nhận Thông Báo (Tuỳ Chọn)

> Bỏ qua bước này nếu không cần nhận thông báo Telegram. Pipeline vẫn chạy bình thường.

1. Mở Telegram, tìm **@BotFather**.
2. Gửi `/newbot`, đặt tên bot và username theo hướng dẫn.
3. BotFather trả về **Bot Token** — lưu vào Secret `TELEGRAM_BOT_TOKEN`.
4. Nhắn bất kỳ tin nào đến bot vừa tạo (để kích hoạt conversation).
5. Mở URL sau trên trình duyệt (thay token thật vào):
   ```
   https://api.telegram.org/bot<BOT_TOKEN>/getUpdates
   ```
6. Tìm `"chat": { "id": 123456 }` trong JSON — số đó là `TELEGRAM_CHAT_ID`.

---

### Bước 6 — Kiểm Tra Server Lần Đầu

SSH vào server để xác nhận môi trường đã sẵn sàng:

```bash
ssh root@160.25.166.147

# Kiểm tra Docker đã cài chưa
docker --version
docker compose version

# Kiểm tra thư mục deploy đã tồn tại chưa (server này đã tạo sẵn rồi)
ls /opt/quanly-trungtam

# Nếu thư mục chưa có (lần setup trên server hoàn toàn mới):
mkdir -p /opt/quanly-trungtam

# Kiểm tra tường lửa
ufw status
# Nếu UFW đang active và chưa mở port 80:
# ufw allow 80/tcp
```

> Server hiện tại đã cài Docker và đã mở port 80. Bước này chỉ cần verify.

---

### Bước 7 — Chạy Deploy Lần Đầu

Sau khi đã setup đủ 6 bước trên, trigger pipeline theo một trong 2 cách:

**Cách 1 — Qua Pull Request (chuẩn):**
```
1. Tạo branch mới từ dev
2. Commit code, push lên GitHub
3. Tạo Pull Request vào nhánh `production`
4. Merge PR → Pipeline tự chạy
```

**Cách 2 — Chạy thủ công (dùng khi cần deploy gấp mà không cần code mới):**
```
GitHub repo → Actions → "Production CI/CD" → Run workflow → Branch: production → Run workflow
```

---

## 4. Theo Dõi & Xác Nhận Deploy Thành Công

### Xem tiến trình pipeline

Vào: GitHub repo → tab **Actions** → chọn workflow đang chạy

Pipeline gồm 3 giai đoạn:
- **Build and push Docker images** — build và push lên Docker Hub (~3-5 phút)
- **CD - Deploy to server** — SSH vào server, deploy, migration, health check (~2-3 phút)
- **Notify Telegram** — gửi kết quả

### Kiểm tra kết quả trên server

```bash
ssh root@160.25.166.147
cd /opt/quanly-trungtam

# Xem containers đang chạy
docker compose --env-file .env.production -f docker-compose.prod.yml ps

# Kết quả mong đợi: 3 containers đều ở trạng thái "running"
# quanly-postgres    running
# quanly-backend     running
# quanly-frontend    running
```

### Kiểm tra ứng dụng

Mở trình duyệt, vào: `http://160.25.166.147`

- Nếu thấy trang đăng nhập → **Deploy thành công** ✅
- Nếu thấy trang lỗi hoặc không load được → Xem phần Troubleshooting bên dưới

---

## 5. Cơ Chế An Toàn Tự Động

Pipeline đã được tích hợp sẵn các cơ chế bảo vệ:

**Rollback tự động:**
> Nếu sau khi deploy, health check thất bại trong 60 giây, pipeline tự động khôi phục lại image phiên bản trước đó.

**Backup database tự động:**
> Trước mỗi lần chạy migration, pipeline tạo 1 bản backup tại `/opt/quanly-trungtam/backups/`. Chỉ giữ 5 bản mới nhất, bản cũ hơn tự xóa.

**Không cho 2 deploy chạy song song:**
> Nếu đang có pipeline chạy, pipeline mới sẽ chờ thay vì chạy đè lên.

---

## 6. Lệnh Thường Dùng Trên Server

```bash
cd /opt/quanly-trungtam

# Xem log backend (theo dõi realtime)
docker compose --env-file .env.production -f docker-compose.prod.yml logs -f backend

# Xem log frontend
docker compose --env-file .env.production -f docker-compose.prod.yml logs -f frontend

# Restart backend (khi cần)
docker compose --env-file .env.production -f docker-compose.prod.yml restart backend

# Chạy migration thủ công
docker compose --env-file .env.production -f docker-compose.prod.yml exec backend npm run migrate

# Liệt kê các bản backup database
ls -lh /opt/quanly-trungtam/backups/
```

---

## 7. Xử Lý Sự Cố

### Pipeline báo lỗi SSH

```
Error: ssh: handshake failed
```

- Kiểm tra `SERVER_SSH_KEY` đã copy **đầy đủ** nội dung private key chưa (kể cả dòng `-----BEGIN...`).
- Kiểm tra public key đã có trong `/root/.ssh/authorized_keys` trên server chưa.
- Thử SSH thủ công: `ssh -i ~/.ssh/quanly_github_actions root@160.25.166.147`

### Pipeline báo lỗi Docker Hub

```
Error: unauthorized: authentication required
```

- Kiểm tra `DOCKERHUB_TOKEN` còn hiệu lực không (vào Docker Hub → Security kiểm tra).
- Regenerate token mới và cập nhật lại GitHub Secret.

### Health check thất bại, pipeline rollback

```bash
# Xem nguyên nhân trực tiếp trên server
docker logs quanly-backend --tail=100
docker logs quanly-postgres --tail=50
```

Nguyên nhân phổ biến:
- `POSTGRES_PASSWORD` trong Secret khác với lúc tạo database lần đầu → không đổi password khi đã có data.
- Migration lỗi → xem log backend để biết lỗi cụ thể.

### Muốn restore database từ backup

```bash
# Liệt kê backup
ls -lh /opt/quanly-trungtam/backups/

# Restore (thay tên file thật vào)
docker exec -i quanly-postgres psql -U postgres db0709 \
  < /opt/quanly-trungtam/backups/backup_YYYYMMDD_HHMMSS.sql
```

---

## 8. Khi Cần Đổi Server Hoặc Thêm Domain

**Đổi server:**
Cập nhật 3 GitHub Secrets: `SERVER_HOST`, `SERVER_USER`, `SERVER_SSH_KEY`.

**Thêm domain + HTTPS:**
1. Trỏ A record DNS về IP server.
2. Cài SSL trên server: `certbot --nginx -d yourdomain.com`
3. Mở port 443: `ufw allow 443/tcp`
4. Cập nhật Secret/env `PRODUCTION_URL` → `https://yourdomain.com` trong file `.github/workflows/production-cicd.yml`.
