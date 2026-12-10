const payosService = require('../services/payos.service');

class PayosController {
  /**
   * POST /:tenantSlug/payments/create-link
   * Học viên tạo link thanh toán cho khoản học phí của mình
   */
  async createPaymentLink(req, res, next) {
    try {
      const { feeItemId } = req.body;
      if (!feeItemId) return res.status(400).json({ message: 'Thiếu feeItemId' });

      // baseUrl: lấy từ header Origin hoặc FRONTEND_URL env
      const baseUrl = req.headers.origin || process.env.FRONTEND_URL || 'http://localhost:5173';
      const tenantSlug = req.tenant.slug;

      const result = await payosService.createPaymentLink(
        req.tenant.id,
        parseInt(feeItemId),
        { id: req.user.id, full_name: req.user.full_name },
        baseUrl,
        tenantSlug
      );

      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /:tenantSlug/payments/status/:orderCode
   * Polling trạng thái đơn hàng
   */
  async getOrderStatus(req, res, next) {
    try {
      const orderCode = parseInt(req.params.orderCode);
      const order = await payosService.getOrderStatus(req.tenant.id, orderCode);
      if (!order) return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });
      // C4 FIX: Chặn học viên xem đơn của học viên khác
      const roles = req.user?.roles || [];
      const isPrivileged = roles.includes('admin') || roles.includes('staff');
      if (!isPrivileged && order.studentId !== req.user.id) {
        return res.status(403).json({ message: 'Bạn không có quyền truy cập đơn hàng này' });
      }
      res.json(order);
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /:tenantSlug/payments/webhook
   * PayOS gọi endpoint này sau khi giao dịch hoàn tất
   * KHÔNG cần authenticate (PayOS gọi từ server của họ)
   * Bảo mật bằng signature verification bên trong service
   */
  async handleWebhook(req, res, next) {
    try {
      const result = await payosService.handleWebhook(req.body);
      // PayOS yêu cầu trả về { code: '00' } để xác nhận nhận webhook thành công
      res.json({ code: '00', desc: 'success', data: result });
    } catch (err) {
      console.error('[PayOS Webhook Error]', err.message);
      // Trả về 200 nhưng báo lỗi để PayOS không retry vô hạn
      res.status(200).json({ code: '99', desc: err.message });
    }
  }

  /**
   * GET /:tenantSlug/payments/my-orders
   * Học viên xem lịch sử đơn hàng của mình
   */
  async getMyOrders(req, res, next) {
    try {
      const { feeItemId } = req.query;
      const orders = await payosService.getStudentOrders(
        req.tenant.id,
        req.user.id,
        feeItemId ? parseInt(feeItemId) : null
      );
      res.json(orders);
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new PayosController();
