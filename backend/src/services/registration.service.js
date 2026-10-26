const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
const emailService = require('./email.service');

const MAX_OTP_ATTEMPTS = 5;
const OTP_EXPIRE_MINUTES = 10;

/**
 * Chuyển tên trung tâm thành slug URL-safe
 * VD: "ABC English Center!" -> "abc-english-center"
 */
function slugify(text) {
  return text
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')    // Bỏ dấu tiếng Việt
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s-]/g, '')       // Giữ lại a-z, 0-9, khoảng trắng, gạch ngang
    .trim()
    .replace(/[\s_]+/g, '-')             // Thay khoảng trắng bằng gạch ngang
    .replace(/-+/g, '-')                 // Loại bỏ gạch ngang liên tiếp
    .replace(/^-|-$/g, '');              // Cắt gạch ngang đầu/cuối
}

// H1 FIX: Dùng crypto.randomInt thay Math.random() — đảm bảo tính ngẫu nhiên mật mã
/** Sinh mã OTP 6 chữ số ngẫu nhiên (cryptographically secure) */
function generateOtpCode() {
  // crypto.randomInt(min, max) — KHÔNG bao gồm max, khoảng [100000, 1000000)
  return String(crypto.randomInt(100000, 1000000));
}


class RegistrationService {
  /**
   * Tạo slug duy nhất từ tên trung tâm
   * Nếu "abc-english" đã tồn tại, thử "abc-english-2", "abc-english-3", ...
   */
  async generateUniqueSlug(name) {
    const base = slugify(name) || 'trungtam';
    let slug = base;
    let suffix = 2;

    // eslint-disable-next-line no-constant-condition
    while (true) {
      const existing = await pool.query('SELECT 1 FROM tenants WHERE slug = $1', [slug]);
      if (!existing.rows.length) return slug;
      slug = `${base}-${suffix}`;
      suffix++;
    }
  }

  /**
   * BƯỚC 1: Validate dữ liệu, gửi OTP về email
   * - Validate các trường đầu vào
   * - Kiểm tra slug & email chưa tồn tại
   * - Hash password
   * - Lưu OTP + payload vào DB
   * - Gửi mail OTP qua SendGrid
   */
  async sendRegistrationOtp({ name, slug, email, password, fullName }) {
    // --- Validate ---
    if (!password || password.length < 6) {
      throw Object.assign(new Error('Mật khẩu phải có ít nhất 6 ký tự'), { status: 400 });
    }
    if (!name || name.trim().length < 2) {
      throw Object.assign(new Error('Tên trung tâm phải có ít nhất 2 ký tự'), { status: 400 });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw Object.assign(new Error('Email không hợp lệ'), { status: 400 });
    }

    // --- Xử lý slug ---
    let finalSlug = slug ? slugify(slug) : await this.generateUniqueSlug(name.trim());
    if (!finalSlug) {
      throw Object.assign(new Error('Đường dẫn (slug) không hợp lệ'), { status: 400 });
    }

    // --- Kiểm tra slug đã tồn tại ---
    const existingSlug = await pool.query('SELECT 1 FROM tenants WHERE slug = $1', [finalSlug]);
    if (existingSlug.rows.length) {
      throw Object.assign(new Error('Đường dẫn (slug) này đã được sử dụng, vui lòng chọn đường dẫn khác'), { status: 409 });
    }

    // --- Kiểm tra email chưa là admin của tenant nào ---
    const existingEmail = await pool.query(
      `SELECT 1 FROM users u
       JOIN roles r ON r.user_id = u.id AND r.tenant_id = u.tenant_id
       WHERE LOWER(u.email) = LOWER($1) AND r.role_type = 'admin'`,
      [email]
    );
    if (existingEmail.rows.length) {
      throw Object.assign(new Error('Email này đã được dùng để đăng ký trung tâm'), { status: 409 });
    }

    // --- Hash password trước khi lưu ---
    const passwordHash = await bcrypt.hash(password, 10);
    const adminFullName = (fullName || name).trim();
    const otpCode = generateOtpCode();
    const expiresAt = new Date(Date.now() + OTP_EXPIRE_MINUTES * 60 * 1000);

    // --- Xóa OTP cũ của email này (nếu có), chèn OTP mới ---
    await pool.query('DELETE FROM otp_verifications WHERE email = $1', [email.toLowerCase()]);
    await pool.query(
      `INSERT INTO otp_verifications (email, otp_code, payload, expires_at)
       VALUES ($1, $2, $3, $4)`,
      [
        email.toLowerCase(),
        otpCode,
        JSON.stringify({ name: name.trim(), slug: finalSlug, email: email.toLowerCase(), passwordHash, fullName: adminFullName }),
        expiresAt,
      ]
    );

    // --- Gửi mail OTP ---
    await emailService.sendOtpEmail(email, otpCode, name.trim());

    return { message: 'OTP đã được gửi đến email của bạn', email: email.toLowerCase() };
  }

  /**
   * BƯỚC 2: Xác thực OTP và tạo tenant
   * - Kiểm tra OTP hợp lệ, chưa hết hạn, chưa dùng, chưa quá số lần thử
   * - Tạo tenant + user admin + role
   * - Trả về JWT token để đăng nhập ngay
   */
  async verifyOtpAndRegister({ email, otpCode }) {
    if (!email || !otpCode) {
      throw Object.assign(new Error('Email và mã OTP là bắt buộc'), { status: 400 });
    }

    const result = await pool.query(
      'SELECT * FROM otp_verifications WHERE email = $1 ORDER BY created_at DESC LIMIT 1',
      [email.toLowerCase()]
    );

    if (!result.rows.length) {
      throw Object.assign(new Error('Không tìm thấy yêu cầu xác thực. Vui lòng gửi lại OTP'), { status: 404 });
    }

    const record = result.rows[0];

    // Đã xác thực rồi
    if (record.verified_at) {
      throw Object.assign(new Error('OTP này đã được sử dụng. Vui lòng đăng ký lại'), { status: 400 });
    }

    // Hết hạn
    if (new Date() > new Date(record.expires_at)) {
      throw Object.assign(new Error('Mã OTP đã hết hạn. Vui lòng gửi lại'), { status: 410 });
    }

    // Quá số lần thử
    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      throw Object.assign(new Error('Bạn đã nhập sai quá nhiều lần. Vui lòng gửi lại OTP mới'), { status: 429 });
    }

    // Sai mã
    if (record.otp_code !== String(otpCode).trim()) {
      await pool.query(
        'UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = $1',
        [record.id]
      );
      const remaining = MAX_OTP_ATTEMPTS - (record.attempts + 1);
      throw Object.assign(
        new Error(`Mã OTP không đúng. Còn ${remaining} lần thử`),
        { status: 400 }
      );
    }

    // --- OTP hợp lệ — bắt đầu tạo tenant ---
    const { name, slug: finalSlug, email: storedEmail, passwordHash, fullName } = record.payload;

    // Kiểm tra lần cuối slug chưa bị ai lấy trong lúc chờ
    const existingSlug = await pool.query('SELECT 1 FROM tenants WHERE slug = $1', [finalSlug]);
    if (existingSlug.rows.length) {
      throw Object.assign(new Error('Đường dẫn (slug) vừa bị người khác đăng ký. Vui lòng tạo lại với slug khác'), { status: 409 });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 1. Tạo tenant
      const tenantResult = await client.query(
        `INSERT INTO tenants (name, slug, email, is_active)
         VALUES ($1, $2, $3, TRUE)
         RETURNING id, name, slug`,
        [name, finalSlug, storedEmail]
      );
      const tenant = tenantResult.rows[0];

      // 2. Tạo user admin
      const userResult = await client.query(
        `INSERT INTO users (tenant_id, full_name, email, password_hash, is_active)
         VALUES ($1, $2, $3, $4, TRUE)
         RETURNING id, tenant_id, full_name, email`,
        [tenant.id, fullName, storedEmail, passwordHash]
      );
      const user = userResult.rows[0];

      // 3. Gán role admin
      await client.query(
        `INSERT INTO roles (tenant_id, user_id, role_type)
         VALUES ($1, $2, 'admin')`,
        [tenant.id, user.id]
      );

      // 4. Đánh dấu OTP đã dùng
      await client.query(
        'UPDATE otp_verifications SET verified_at = NOW() WHERE id = $1',
        [record.id]
      );

      await client.query('COMMIT');

      // 5. Tạo JWT token để đăng nhập ngay
      const token = jwt.sign(
        { userId: user.id, tenantId: tenant.id, roles: ['admin'] },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
      );

      return {
        token,
        tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug },
        user: {
          id: user.id,
          fullName: user.full_name,
          email: user.email,
          roles: ['admin'],
          tenantId: tenant.id,
        },
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Đăng ký tenant mới (legacy — giữ lại để không break route cũ)
   */
  async register({ name, slug, email, password, fullName }) {
    // Validate độ dài mật khẩu
    if (!password || password.length < 6) {
      throw Object.assign(new Error('Mật khẩu phải có ít nhất 6 ký tự'), { status: 400 });
    }

    // Validate tên trung tâm
    if (!name || name.trim().length < 2) {
      throw Object.assign(new Error('Tên trung tâm phải có ít nhất 2 ký tự'), { status: 400 });
    }

    // Validate email
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw Object.assign(new Error('Email không hợp lệ'), { status: 400 });
    }

    // Xử lý slug: ưu tiên slug từ client gửi lên, nếu không có mới tự sinh
    let finalSlug = slug ? slugify(slug) : await this.generateUniqueSlug(name.trim());
    if (!finalSlug) {
      throw Object.assign(new Error('Đường dẫn (slug) không hợp lệ'), { status: 400 });
    }

    // Kiểm tra slug đã tồn tại chưa
    const existingSlug = await pool.query('SELECT 1 FROM tenants WHERE slug = $1', [finalSlug]);
    if (existingSlug.rows.length) {
      throw Object.assign(new Error('Đường dẫn (slug) này đã được sử dụng, vui lòng chọn đường dẫn khác'), { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const adminFullName = (fullName || name).trim();

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 1. Tạo tenant
      const tenantResult = await client.query(
        `INSERT INTO tenants (name, slug, email, is_active)
         VALUES ($1, $2, $3, TRUE)
         RETURNING id, name, slug`,
        [name.trim(), finalSlug, email.toLowerCase()]
      );
      const tenant = tenantResult.rows[0];

      // 2. Kiểm tra email đã tồn tại trong tenant này chưa (trường hợp cực kỳ hiếm)
      const emailCheck = await client.query(
        'SELECT 1 FROM users WHERE tenant_id = $1 AND email = $2',
        [tenant.id, email.toLowerCase()]
      );
      if (emailCheck.rows.length) {
        throw Object.assign(new Error('Email này đã được sử dụng'), { status: 409 });
      }

      // 3. Tạo user admin
      const userResult = await client.query(
        `INSERT INTO users (tenant_id, full_name, email, password_hash, is_active)
         VALUES ($1, $2, $3, $4, TRUE)
         RETURNING id, tenant_id, full_name, email`,
        [tenant.id, adminFullName, email.toLowerCase(), passwordHash]
      );
      const user = userResult.rows[0];

      // 4. Gán role admin
      await client.query(
        `INSERT INTO roles (tenant_id, user_id, role_type)
         VALUES ($1, $2, 'admin')`,
        [tenant.id, user.id]
      );

      await client.query('COMMIT');

      // 5. Tạo JWT token để đăng nhập ngay
      const token = jwt.sign(
        {
          userId: user.id,
          tenantId: tenant.id,
          roles: ['admin'],
        },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
      );

      return {
        token,
        tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug },
        user: {
          id: user.id,
          fullName: user.full_name,
          email: user.email,
          roles: ['admin'],
          tenantId: tenant.id,
        },
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Kiểm tra tên trung tâm để preview slug (không tạo DB)
   */
  async previewSlug(name) {
    if (!name || !name.trim()) return '';
    const slug = await this.generateUniqueSlug(name.trim());
    return slug;
  }
}

module.exports = new RegistrationService();
