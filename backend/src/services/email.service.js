const sgMail = require('@sendgrid/mail');

class EmailService {
  /**
   * Gửi OTP xác thực đăng ký trung tâm
   * @param {string} toEmail - Email người nhận
   * @param {string} otpCode - Mã OTP 6 chữ số
   * @param {string} tenantName - Tên trung tâm đang đăng ký
   */
  async sendOtpEmail(toEmail, otpCode, tenantName) {
    const apiKey = process.env.SENDGRID_API_KEY;
    const fromEmail = process.env.SENDGRID_FROM_EMAIL || 'noreply@yourdomain.com';

    // Log ra console để tiện theo dõi và test trong lúc phát triển
    console.log(`\n========================================`);
    console.log(`📩 [OTP EMAIL SENDER]`);
    console.log(`➡️ To: ${toEmail}`);
    console.log(`🏫 Center: ${tenantName}`);
    console.log(`🔑 OTP Code: ${otpCode}`);
    console.log(`========================================\n`);

    if (!apiKey || apiKey.startsWith('SG.your_') || apiKey === 'your_sendgrid_api_key_here') {
      console.warn('⚠️ [SendGrid] SENDGRID_API_KEY chưa được thiết lập hợp lệ trong .env. OTP đã được log ở terminal trên.');
      return;
    }

    sgMail.setApiKey(apiKey);

    const html = `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Xác thực OTP</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="480" cellpadding="0" cellspacing="0"
          style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#6366f1,#0ea5e9);padding:32px 40px;text-align:center;">
              <div style="font-size:32px;margin-bottom:8px;">🏫</div>
              <h1 style="color:#fff;font-size:20px;font-weight:700;margin:0;">Quản lý Trung tâm Ngoại ngữ</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:36px 40px;">
              <p style="font-size:15px;color:#334155;margin:0 0 8px;">Xin chào,</p>
              <p style="font-size:15px;color:#334155;margin:0 0 24px;line-height:1.6;">
                Bạn đang đăng ký tài khoản quản trị cho trung tâm
                <strong style="color:#6366f1;">${tenantName}</strong>.
                Vui lòng sử dụng mã OTP bên dưới để hoàn tất xác thực:
              </p>

              <!-- OTP Box -->
              <div style="background:#f8fafc;border:2px dashed #c7d2fe;border-radius:12px;padding:24px;text-align:center;margin:0 0 24px;">
                <p style="font-size:13px;color:#64748b;margin:0 0 8px;letter-spacing:0.05em;text-transform:uppercase;">Mã xác thực OTP</p>
                <div style="font-size:40px;font-weight:800;letter-spacing:10px;color:#4f46e5;font-family:'Courier New',monospace;">${otpCode}</div>
              </div>

              <p style="font-size:13px;color:#64748b;margin:0 0 8px;">
                ⏰ Mã có hiệu lực trong <strong>10 phút</strong>.
              </p>
              <p style="font-size:13px;color:#64748b;margin:0;">
                🔒 Không chia sẻ mã này với bất kỳ ai. Nếu bạn không thực hiện đăng ký này, hãy bỏ qua email.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#f8fafc;padding:20px 40px;text-align:center;border-top:1px solid #e2e8f0;">
              <p style="font-size:12px;color:#94a3b8;margin:0;">
                © ${new Date().getFullYear()} Quản lý Trung tâm Ngoại ngữ. Email này được gửi tự động, vui lòng không trả lời.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim();

    const msg = {
      to: toEmail,
      from: fromEmail,
      subject: `[${otpCode}] Mã xác thực đăng ký trung tâm ${tenantName}`,
      text: `Mã OTP xác thực đăng ký trung tâm "${tenantName}" của bạn là: ${otpCode}\nMã có hiệu lực trong 10 phút.`,
      html,
    };

    try {
      await sgMail.send(msg);
      console.log(`✅ [SendGrid] Đã gửi OTP thành công tới ${toEmail}`);
    } catch (error) {
      console.error('❌ [SendGrid Error]:', error?.response?.body || error.message);
      throw new Error('Không thể gửi email OTP qua SendGrid. Vui lòng kiểm tra API Key hoặc người gửi xác thực (Sender Identity).');
    }
  }
}

module.exports = new EmailService();
