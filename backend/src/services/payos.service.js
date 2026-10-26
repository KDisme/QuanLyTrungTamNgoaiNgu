const { PayOS } = require('@payos/node');
const pool = require('../config/database');
const feeService = require('./fee.service');

// Lazy init — tránh crash khi server khởi động mà chưa có key thật
let _payosClient = null;
function getPayosClient() {
  if (!_payosClient) {
    if (!process.env.PAYOS_CLIENT_ID || process.env.PAYOS_CLIENT_ID === 'your_payos_client_id') {
      throw new Error('PayOS chưa được cấu hình. Vui lòng điền PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY vào backend/.env');
    }
    _payosClient = new PayOS({
      clientId: process.env.PAYOS_CLIENT_ID,
      apiKey: process.env.PAYOS_API_KEY,
      checksumKey: process.env.PAYOS_CHECKSUM_KEY,
    });
  }
  return _payosClient;
}

class PayosService {
  /**
   * Tạo link thanh toán PayOS cho một fee_collection_item
   * @param {number} tenantId
   * @param {number} feeItemId  - ID của fee_collection_items
   * @param {object} student    - { id, full_name }
   * @param {string} baseUrl    - URL gốc frontend (VD: http://localhost:5173)
   * @param {string} tenantSlug
   */
  async createPaymentLink(tenantId, feeItemId, student, baseUrl, tenantSlug) {
    // 1. Lấy thông tin fee item
    const itemResult = await pool.query(
      `SELECT fci.*, fc.name AS collection_name, fc.status AS collection_status
       FROM fee_collection_items fci
       JOIN fee_collections fc ON fc.id = fci.collection_id
       WHERE fci.id = $1 AND fci.tenant_id = $2`,
      [feeItemId, tenantId]
    );
    if (!itemResult.rows.length) throw new Error('Không tìm thấy khoản học phí');
    const item = itemResult.rows[0];

    if (item.collection_status !== 'active') {
      throw new Error('Đợt thu chưa được kích hoạt, không thể thanh toán');
    }
    if (item.student_id !== student.id) {
      throw new Error('Bạn không có quyền thanh toán khoản học phí này');
    }

    const remaining = parseFloat(item.amount_due) - parseFloat(item.amount_paid);
    if (remaining <= 0) throw new Error('Khoản học phí này đã được thanh toán đầy đủ');

    // 2. Kiểm tra đơn hàng đang pending (tránh tạo trùng)
    const existingOrder = await pool.query(
      `SELECT * FROM payment_orders
       WHERE fee_item_id = $1 AND tenant_id = $2 AND status = 'pending'
       ORDER BY created_at DESC LIMIT 1`,
      [feeItemId, tenantId]
    );
    // Nếu đã có link còn hạn, trả lại link cũ
    if (existingOrder.rows.length) {
      const ord = existingOrder.rows[0];
      const expiredAt = ord.expired_at ? new Date(ord.expired_at) : null;
      if (!expiredAt || expiredAt > new Date()) {
        return {
          orderId: ord.id,
          orderCode: ord.order_code,
          checkoutUrl: ord.checkout_url,
          qrCode: ord.qr_code,
          amount: ord.amount,
          status: ord.status,
        };
      }
      // Hết hạn → đánh dấu expired
      await pool.query(
        `UPDATE payment_orders SET status='expired', updated_at=NOW() WHERE id=$1`,
        [ord.id]
      );
    }

    // 3. Tạo orderCode duy nhất (số nguyên, tối đa 9 chữ số theo PayOS)
    const orderCode = parseInt(`${Date.now()}`.slice(-8) + `${feeItemId % 10}`);

    const amountInt = Math.round(remaining); // PayOS yêu cầu số nguyên VND
    const description = `HP ${item.collection_name || `MH${feeItemId}`}`.slice(0, 25); // max 25 ký tự

    const returnUrl = `${baseUrl}/${tenantSlug}/student/payment/result?orderCode=${orderCode}&status=PAID`;
    const cancelUrl  = `${baseUrl}/${tenantSlug}/student/payment/result?orderCode=${orderCode}&status=CANCELLED`;

    // 4. Gọi PayOS API
    const payosBody = {
      orderCode,
      amount: amountInt,
      description,
      items: [
        {
          name: item.collection_name || 'Học phí',
          quantity: 1,
          price: amountInt,
        },
      ],
      returnUrl,
      cancelUrl,
      expiredAt: Math.floor((Date.now() + 15 * 60 * 1000) / 1000), // hết hạn sau 15 phút
    };

    const payosResponse = await getPayosClient().paymentRequests.create(payosBody);

    // 5. Lưu vào DB
    const insertResult = await pool.query(
      `INSERT INTO payment_orders
         (tenant_id, fee_item_id, student_id, order_code, amount, description, status,
          payos_payment_link_id, checkout_url, qr_code, cancel_url, return_url, expired_at)
       VALUES ($1,$2,$3,$4,$5,$6,'pending',$7,$8,$9,$10,$11, NOW() + INTERVAL '15 minutes')
       RETURNING *`,
      [
        tenantId, feeItemId, student.id, orderCode, amountInt, description,
        payosResponse.paymentLinkId,
        payosResponse.checkoutUrl,
        payosResponse.qrCode,
        cancelUrl,
        returnUrl,
      ]
    );

    const order = insertResult.rows[0];
    return {
      orderId: order.id,
      orderCode: order.order_code,
      checkoutUrl: order.checkout_url,
      qrCode: order.qr_code,
      amount: order.amount,
      status: order.status,
    };
  }

  /**
   * H8 FIX: Đánh dấu đơn hàng là đã thanh toán và ghi nhận vào hệ thống học phí trong CÙNG 1 TRANSACTION
   */
  async _markOrderAsPaid(order, amount, orderCode) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Khóa đơn hàng FOR UPDATE để tránh race-condition giữa webhook và polling
      const orderLock = await client.query(
        'SELECT * FROM payment_orders WHERE id=$1 FOR UPDATE',
        [order.id]
      );
      if (!orderLock.rows.length) {
        await client.query('ROLLBACK');
        return;
      }
      if (orderLock.rows[0].status === 'paid') {
        await client.query('COMMIT');
        return; // Đã xử lý rồi
      }

      // R3 FIX: Xử lý thu một phần / thu thừa an toàn, không rollback làm kẹt đơn hàng
      const paidAmount = parseFloat(amount);
      const expectedAmount = parseFloat(order.amount);
      let orderStatus = 'paid';

      if (paidAmount < expectedAmount - 1) {
        orderStatus = 'underpaid';
        console.warn(`[PayOS] Đơn ${orderCode} thanh toán thiếu (${paidAmount} / ${expectedAmount})`);
      } else if (paidAmount > expectedAmount + 1) {
        orderStatus = 'overpaid';
        console.log(`[PayOS] Đơn ${orderCode} thanh toán thừa (${paidAmount} / ${expectedAmount})`);
      }

      // 1. Cập nhật bảng payment_orders
      await client.query(
        `UPDATE payment_orders SET status=$1, paid_at=NOW(), updated_at=NOW() WHERE id=$2`,
        [orderStatus, order.id]
      );

      // 2. Ghi nhận thanh toán vào hệ thống học phí trong CÙNG transaction
      const checkItem = await client.query(
        `SELECT status, amount_due, amount_paid FROM fee_collection_items WHERE id = $1 FOR UPDATE`,
        [order.fee_item_id]
      );
      if (checkItem.rows.length) {
        // 3. Ghi nhận thanh toán vào hệ thống học phí trong CÙNG transaction
        await feeService.recordPayment(
          order.tenant_id,
          order.fee_item_id,
          {
            amount: paidAmount,
            paymentMethod: 'transfer',
            note: `Thanh toán online qua PayOS (VietQR) - Mã đơn: ${orderCode}${orderStatus === 'underpaid' ? ' (Thanh toán một phần)' : ''}`,
            paidDate: new Date().toISOString().split('T')[0],
          },
          order.student_id,
          { id: order.student_id, roles: ['student'], full_name: 'Học viên' },
          client
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`[PayOS] Lỗi khi xử lý atomic _markOrderAsPaid cho đơn ${orderCode}:`, err.message);
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Đồng bộ tất cả đơn pending của học viên từ PayOS API
   */
  async syncPendingStudentOrders(tenantId, studentId) {
    try {
      const pendingOrders = await pool.query(
        `SELECT * FROM payment_orders WHERE tenant_id = $1 AND student_id = $2 AND status = 'pending'`,
        [tenantId, studentId]
      );
      for (const order of pendingOrders.rows) {
        try {
          const payosInfo = await getPayosClient().paymentRequests.get(parseInt(order.order_code));
          if (payosInfo && payosInfo.status === 'PAID') {
            await this._markOrderAsPaid(order, payosInfo.amountPaid || payosInfo.amount || order.amount, order.order_code);
          } else if (payosInfo && (payosInfo.status === 'CANCELLED' || payosInfo.status === 'EXPIRED')) {
            await pool.query(
              `UPDATE payment_orders SET status=$1, updated_at=NOW() WHERE id=$2`,
              [payosInfo.status.toLowerCase(), order.id]
            );
          }
        } catch (e) {
          // Bỏ qua lỗi từng đơn
        }
      }
    } catch (e) {
      // Bỏ qua nếu lỗi
    }
  }

  /**
   * Kiểm tra trạng thái đơn hàng (dùng để polling từ frontend)
   * Tự động gọi PayOS API để sync nếu đơn vẫn pending (hỗ trợ local không có webhook)
   */
  async getOrderStatus(tenantId, orderCode) {
    const result = await pool.query(
      `SELECT * FROM payment_orders WHERE order_code = $1 AND tenant_id = $2`,
      [orderCode, tenantId]
    );
    if (!result.rows.length) return null;
    let order = result.rows[0];

    // Nếu đơn hàng đang pending trong DB, chủ động hỏi PayOS API
    if (order.status === 'pending') {
      try {
        const payosInfo = await getPayosClient().paymentRequests.get(orderCode);
        if (payosInfo && payosInfo.status === 'PAID') {
          await this._markOrderAsPaid(order, payosInfo.amountPaid || payosInfo.amount || order.amount, orderCode);
          const updated = await pool.query(`SELECT * FROM payment_orders WHERE id = $1`, [order.id]);
          order = updated.rows[0];
        } else if (payosInfo && (payosInfo.status === 'CANCELLED' || payosInfo.status === 'EXPIRED')) {
          await pool.query(
            `UPDATE payment_orders SET status=$1, updated_at=NOW() WHERE id=$2`,
            [payosInfo.status.toLowerCase(), order.id]
          );
          order.status = payosInfo.status.toLowerCase();
        }
      } catch (err) {
        console.warn(`[PayOS getOrderStatus sync] ${err.message}`);
      }
    }

    return {
      orderId: order.id,
      orderCode: order.order_code,
      studentId: order.student_id,
      feeItemId: order.fee_item_id,
      amount: order.amount,
      status: order.status,
      checkoutUrl: order.checkout_url,
      qrCode: order.qr_code,
      paidAt: order.paid_at,
    };
  }

  /**
   * Xử lý webhook từ PayOS (gọi sau khi xác thực chữ ký)
   * PayOS gọi URL này khi giao dịch thành công/thất bại
   */
  async handleWebhook(webhookData) {
    // Xác thực chữ ký từ PayOS
    let verifiedData;
    try {
      verifiedData = await getPayosClient().webhooks.verify(webhookData);
    } catch (err) {
      throw new Error(`Webhook signature không hợp lệ: ${err.message}`);
    }

    const { orderCode, code, amount } = verifiedData;

    // Tìm đơn hàng trong DB
    const orderResult = await pool.query(
      `SELECT * FROM payment_orders WHERE order_code = $1`,
      [orderCode]
    );
    if (!orderResult.rows.length) {
      return { ignored: true, reason: 'Order not found' };
    }
    const order = orderResult.rows[0];

    if (order.status === 'paid') {
      return { alreadyProcessed: true };
    }

    if (code === '00') {
      await this._markOrderAsPaid(order, amount, orderCode);
      return { success: true, orderCode, feeItemId: order.fee_item_id };
    } else {
      await pool.query(
        `UPDATE payment_orders SET status='cancelled', updated_at=NOW() WHERE id=$1`,
        [order.id]
      );
      return { cancelled: true, orderCode };
    }
  }

  /**
   * Lấy danh sách payment orders của student
   */
  async getStudentOrders(tenantId, studentId, feeItemId) {
    const conditions = ['tenant_id=$1', 'student_id=$2'];
    const params = [tenantId, studentId];
    if (feeItemId) {
      conditions.push(`fee_item_id=$${params.length + 1}`);
      params.push(feeItemId);
    }
    const result = await pool.query(
      `SELECT * FROM payment_orders WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC LIMIT 20`,
      params
    );
    return result.rows;
  }
}

module.exports = new PayosService();
