const { OAuth2Client } = require('google-auth-library');
const pool = require('../config/database');
const authService = require('./auth.service');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

class GoogleAuthService {
  async verifyGoogleToken(idToken) {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    return ticket.getPayload(); // { sub, email, name, picture, ... }
  }

  async loginWithGoogle(tenantId, idToken) {
    const payload = await this.verifyGoogleToken(idToken);
    const { email, name, sub: googleId } = payload;

    // Tìm user theo email trong tenant
    const result = await pool.query(
      `SELECT u.*, array_agg(r.role_type) as roles
       FROM users u
       LEFT JOIN roles r ON r.user_id = u.id AND r.tenant_id = u.tenant_id
       WHERE u.tenant_id = $1 AND LOWER(u.email) = LOWER($2) AND u.is_active = TRUE
       GROUP BY u.id`,
      [tenantId, email]
    );

    if (!result.rows.length) {
      throw Object.assign(
        new Error('Học viên không tồn tại trong hệ thống. Vui lòng liên hệ chủ trung tâm để được tạo tài khoản.'),
        { status: 404 }
      );
    }

    const user = result.rows[0];

    // Cập nhật google_id nếu chưa có, và cập nhật last_login_at
    if (!user.google_id) {
      await pool.query(
        'UPDATE users SET google_id = $1, last_login_at = NOW() WHERE id = $2',
        [googleId, user.id]
      );
    } else {
      await pool.query(
        'UPDATE users SET last_login_at = NOW() WHERE id = $1',
        [user.id]
      );
    }

    const token = authService.generateToken(user);
    return {
      token,
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        phone: user.phone,
        roles: user.roles.filter(Boolean),
        tenantId: user.tenant_id,
      },
    };
  }
}

module.exports = new GoogleAuthService();
