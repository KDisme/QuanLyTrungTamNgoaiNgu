import React, { useEffect, useState, useRef, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { feesApi, payosApi } from '../../api';
import { useAuth } from '../../hooks/useAuth';
import { Loading } from '../../components/common';
import toast from 'react-hot-toast';

const fmt = (n: any) => parseFloat(n || 0).toLocaleString('vi-VN') + 'đ';

type FeeStatus = 'pending' | 'partial' | 'paid' | 'waived';

interface FeeRow {
  id: number;
  collection_name: string;
  amount_due: number;
  amount_paid: number;
  status: FeeStatus;
  due_date?: string;
  collection_status?: string;
}

interface PaymentOrder {
  orderId: number;
  orderCode: number;
  checkoutUrl: string;
  qrCode: string;
  amount: number;
  status: 'pending' | 'paid' | 'cancelled' | 'expired';
}

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  pending:  { label: 'Chưa đóng', color: '#f59e0b' },
  partial:  { label: 'Đóng một phần', color: '#3b82f6' },
  paid:     { label: 'Đã đóng', color: '#10b981' },
  waived:   { label: 'Miễn giảm', color: '#8b5cf6' },
};

// ─── PayOS QR Modal ──────────────────────────────────────────────────────────
function PaymentModal({
  order,
  feeName,
  onClose,
  onPaid,
}: {
  order: PaymentOrder;
  feeName: string;
  onClose: () => void;
  onPaid: () => void;
}) {
  const [timeLeft, setTimeLeft] = useState(15 * 60); // 15 phút
  const [polling, setPolling] = useState(true);
  const [paid, setPaid] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const checkStatus = useCallback(async () => {
    try {
      const res = await payosApi.getOrderStatus(order.orderCode);
      if (res.data?.status === 'paid') {
        setPaid(true);
        setPolling(false);
        clearInterval(pollRef.current!);
        clearInterval(timerRef.current!);
        toast.success('Thanh toán thành công! 🎉');
        setTimeout(onPaid, 2000);
      } else if (res.data?.status === 'cancelled' || res.data?.status === 'expired') {
        setPolling(false);
        clearInterval(pollRef.current!);
      }
    } catch {
      // ignore
    }
  }, [order.orderCode, onPaid]);

  useEffect(() => {
    // Kiểm tra ngay lập tức khi mở modal
    checkStatus();
    // Poll mỗi 2.5 giây
    pollRef.current = setInterval(checkStatus, 2500);
    // Đếm ngược thời gian
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(pollRef.current!);
          setPolling(false);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => {
      clearInterval(pollRef.current!);
      clearInterval(timerRef.current!);
    };
  }, [checkStatus]);


  const minutes = Math.floor(timeLeft / 60).toString().padStart(2, '0');
  const seconds = (timeLeft % 60).toString().padStart(2, '0');

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="payment-modal" role="dialog" aria-modal="true">
        {/* Header */}
        <div className="payment-modal__header">
          <div className="payment-modal__logo">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
              <rect width="24" height="24" rx="6" fill="#0066FF"/>
              <path d="M7 12h10M12 7v10" stroke="white" strokeWidth="2.5" strokeLinecap="round"/>
            </svg>
            <span>PayOS</span>
          </div>
          <button className="modal-close-btn" onClick={onClose} aria-label="Đóng">✕</button>
        </div>

        {paid ? (
          <div className="payment-modal__success">
            <div className="success-icon">✅</div>
            <h3>Thanh toán thành công!</h3>
            <p>Học phí <strong>{feeName}</strong> đã được ghi nhận.</p>
          </div>
        ) : (
          <>
            <div className="payment-modal__info">
              <div className="payment-modal__fee-name">{feeName}</div>
              <div className="payment-modal__amount">{fmt(order.amount)}</div>
            </div>

            {/* QR Code */}
            {order.qrCode && (
              <div className="payment-modal__qr-wrap">
                {order.qrCode.startsWith('http') || order.qrCode.startsWith('data:') ? (
                  <img
                    src={order.qrCode}
                    alt="QR Code thanh toán"
                    className="payment-modal__qr"
                  />
                ) : (
                  <div className="payment-modal__qr-box">
                    <QRCodeSVG
                      value={order.qrCode}
                      size={210}
                      level="M"
                      includeMargin={true}
                    />
                  </div>
                )}
                <p className="payment-modal__qr-hint">
                  Mở app ngân hàng bất kỳ → Quét QR → Xác nhận
                </p>
              </div>
            )}

            {/* Timer & status */}
            <div className="payment-modal__timer-row">
              {polling ? (
                <>
                  <span className="payment-modal__spinner" />
                  <span className="payment-modal__timer-text">
                    Đang chờ thanh toán… Còn{' '}
                    <strong style={{ color: timeLeft < 60 ? '#ef4444' : '#0066FF' }}>
                      {minutes}:{seconds}
                    </strong>
                  </span>
                </>
              ) : timeLeft <= 0 ? (
                <span style={{ color: '#ef4444' }}>⏰ Đã hết thời gian thanh toán</span>
              ) : (
                <span style={{ color: '#ef4444' }}>❌ Giao dịch bị huỷ</span>
              )}
            </div>

            {/* Fallback link */}
            {order.checkoutUrl && (
              <a
                href={order.checkoutUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-outline payment-modal__link-btn"
              >
                Mở trang thanh toán PayOS ↗
              </a>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function StudentFeesPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<FeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [payingItemId, setPayingItemId] = useState<number | null>(null);
  const [activeOrder, setActiveOrder] = useState<PaymentOrder | null>(null);
  const [activeFeeName, setActiveFeeName] = useState('');

  const loadFees = useCallback(() => {
    if (!user) return;
    setLoading(true);
    feesApi.getStudentCollections(user.id)
      .then(r => {
        const data = Array.isArray(r.data) ? r.data : r.data?.data || [];
        setRows(data);
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => { loadFees(); }, [loadFees]);

  const handlePay = async (row: FeeRow) => {
    if (row.collection_status && row.collection_status !== 'active') {
      toast.error('Đợt thu này chưa được kích hoạt, chưa thể thanh toán.');
      return;
    }
    setPayingItemId(row.id);
    try {
      const res = await payosApi.createPaymentLink(row.id);
      setActiveOrder(res.data);
      setActiveFeeName(row.collection_name || 'Học phí');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Không thể tạo link thanh toán. Thử lại sau.');
    } finally {
      setPayingItemId(null);
    }
  };

  const handlePaid = () => {
    setActiveOrder(null);
    loadFees(); // Reload để cập nhật trạng thái
  };

  if (loading) return <Loading />;

  const pendingRows = rows.filter(r => r.status !== 'paid' && r.status !== 'waived');
  const paidRows    = rows.filter(r => r.status === 'paid' || r.status === 'waived');
  const totalDue    = pendingRows.reduce((s, r) => s + (parseFloat(r.amount_due as any) - parseFloat(r.amount_paid as any)), 0);

  return (
    <>
      <div>
        {/* Header */}
        <div className="page-header">
          <h1 className="page-title">Học phí của tôi</h1>
          <div className="page-subtitle">Xem và thanh toán học phí trực tuyến qua PayOS</div>
        </div>

        {/* Summary cards */}
        {pendingRows.length > 0 && (
          <div className="student-fees__summary">
            <div className="fees-summary-card fees-summary-card--warn">
              <div className="fees-summary-card__icon">⚠️</div>
              <div>
                <div className="fees-summary-card__label">Cần thanh toán</div>
                <div className="fees-summary-card__value">{fmt(totalDue)}</div>
              </div>
            </div>
            <div className="fees-summary-card fees-summary-card--info">
              <div className="fees-summary-card__icon">📋</div>
              <div>
                <div className="fees-summary-card__label">Số khoản chưa đóng</div>
                <div className="fees-summary-card__value">{pendingRows.length} khoản</div>
              </div>
            </div>
          </div>
        )}

        {/* Pending fees */}
        {pendingRows.length > 0 && (
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="card-header" style={{ borderBottom: '1px solid var(--border)', padding: '16px 20px', fontWeight: 600 }}>
              Khoản học phí chưa đóng
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>Đợt thu</th>
                  <th style={{ textAlign: 'right' }}>Số tiền</th>
                  <th style={{ textAlign: 'right' }}>Đã đóng</th>
                  <th style={{ textAlign: 'right' }}>Còn lại</th>
                  <th>Trạng thái</th>
                  <th style={{ textAlign: 'center' }}>Thanh toán</th>
                </tr>
              </thead>
              <tbody>
                {pendingRows.map(r => {
                  const due = parseFloat(r.amount_due as any) || 0;
                  const paid = parseFloat(r.amount_paid as any) || 0;
                  const remaining = due - paid;
                  const statusMeta = STATUS_LABEL[r.status] || STATUS_LABEL.pending;
                  const canPay = remaining > 0 && r.collection_status === 'active';
                  const isCreating = payingItemId === r.id;

                  return (
                    <tr key={r.id}>
                      <td style={{ fontWeight: 500 }}>{r.collection_name || '—'}</td>
                      <td style={{ textAlign: 'right' }}>{fmt(due)}</td>
                      <td style={{ textAlign: 'right', color: paid > 0 ? '#10b981' : undefined }}>{fmt(paid)}</td>
                      <td style={{ textAlign: 'right', color: '#ef4444', fontWeight: 600 }}>{fmt(remaining)}</td>
                      <td>
                        <span
                          className="status-badge"
                          style={{
                            background: statusMeta.color + '22',
                            color: statusMeta.color,
                            border: `1px solid ${statusMeta.color}44`,
                            padding: '3px 10px',
                            borderRadius: 20,
                            fontSize: 12,
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {canPay ? (
                          <button
                            id={`pay-btn-${r.id}`}
                            className="btn btn-primary"
                            style={{ fontSize: 13, padding: '6px 16px', minWidth: 130 }}
                            onClick={() => handlePay(r)}
                            disabled={isCreating}
                          >
                            {isCreating ? (
                              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span className="payment-modal__spinner" style={{ width: 14, height: 14 }} />
                                Đang tạo…
                              </span>
                            ) : (
                              '💳 Thanh toán online'
                            )}
                          </button>
                        ) : r.collection_status !== 'active' ? (
                          <span style={{ color: 'var(--gray-400)', fontSize: 12 }}>Chưa kích hoạt</span>
                        ) : (
                          <span style={{ color: 'var(--gray-400)', fontSize: 12 }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Paid fees */}
        {paidRows.length > 0 && (
          <div className="card">
            <div className="card-header" style={{ borderBottom: '1px solid var(--border)', padding: '16px 20px', fontWeight: 600 }}>
              Đã thanh toán
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>Đợt thu</th>
                  <th style={{ textAlign: 'right' }}>Số tiền</th>
                  <th style={{ textAlign: 'right' }}>Đã đóng</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {paidRows.map(r => {
                  const statusMeta = STATUS_LABEL[r.status] || STATUS_LABEL.paid;
                  return (
                    <tr key={r.id}>
                      <td style={{ fontWeight: 500 }}>{r.collection_name || '—'}</td>
                      <td style={{ textAlign: 'right' }}>{fmt(r.amount_due)}</td>
                      <td style={{ textAlign: 'right', color: '#10b981' }}>{fmt(r.amount_paid)}</td>
                      <td>
                        <span
                          className="status-badge"
                          style={{
                            background: statusMeta.color + '22',
                            color: statusMeta.color,
                            border: `1px solid ${statusMeta.color}44`,
                            padding: '3px 10px',
                            borderRadius: 20,
                            fontSize: 12,
                            fontWeight: 600,
                          }}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {rows.length === 0 && (
          <div className="card" style={{ textAlign: 'center', padding: 60, color: 'var(--gray-400)' }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>🎉</div>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>Chưa có khoản học phí nào</div>
            <div style={{ fontSize: 13 }}>Các đợt thu sẽ xuất hiện ở đây khi được tạo.</div>
          </div>
        )}

        {/* PayOS Info */}
        <div className="student-fees__payos-info">
          <span className="student-fees__payos-badge">🔒 Bảo mật bởi PayOS</span>
          <span>Hỗ trợ tất cả ngân hàng Việt Nam qua VietQR · Ví điện tử</span>
        </div>
      </div>

      {/* Payment Modal */}
      {activeOrder && (
        <PaymentModal
          order={activeOrder}
          feeName={activeFeeName}
          onClose={() => {
            setActiveOrder(null);
            loadFees();
          }}
          onPaid={handlePaid}
        />
      )}

      {/* Inline styles */}
      <style>{`
        .student-fees__summary {
          display: flex;
          gap: 16px;
          margin-bottom: 24px;
          flex-wrap: wrap;
        }
        .fees-summary-card {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 16px 24px;
          border-radius: 12px;
          flex: 1;
          min-width: 200px;
        }
        .fees-summary-card--warn {
          background: #fef3c7;
          border: 1px solid #fcd34d;
          color: #92400e;
        }
        .fees-summary-card--info {
          background: #eff6ff;
          border: 1px solid #bfdbfe;
          color: #1e40af;
        }
        .fees-summary-card__icon { font-size: 28px; }
        .fees-summary-card__label { font-size: 12px; opacity: 0.8; margin-bottom: 2px; }
        .fees-summary-card__value { font-size: 20px; font-weight: 700; }

        .student-fees__payos-info {
          margin-top: 20px;
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 12px;
          color: var(--gray-400);
        }
        .student-fees__payos-badge {
          background: #eff6ff;
          color: #1d4ed8;
          border: 1px solid #bfdbfe;
          padding: 3px 10px;
          border-radius: 20px;
          font-weight: 600;
          white-space: nowrap;
        }

        /* ── Modal ── */
        .modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.55);
          backdrop-filter: blur(4px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 9999;
          padding: 16px;
        }
        .payment-modal {
          background: var(--surface, #fff);
          border-radius: 20px;
          width: 100%;
          max-width: 420px;
          box-shadow: 0 24px 80px rgba(0,0,0,0.25);
          overflow: hidden;
          animation: modalIn .25s cubic-bezier(.34,1.56,.64,1);
        }
        @keyframes modalIn {
          from { opacity:0; transform: scale(.88) translateY(20px); }
          to   { opacity:1; transform: scale(1) translateY(0); }
        }
        .payment-modal__header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 18px 20px 14px;
          border-bottom: 1px solid var(--border, #e5e7eb);
        }
        .payment-modal__logo {
          display: flex;
          align-items: center;
          gap: 8px;
          font-weight: 700;
          font-size: 17px;
          color: #0066FF;
        }
        .modal-close-btn {
          background: none;
          border: none;
          font-size: 18px;
          cursor: pointer;
          color: var(--gray-400, #9ca3af);
          padding: 4px 8px;
          border-radius: 8px;
          transition: background .15s;
        }
        .modal-close-btn:hover { background: var(--gray-100, #f3f4f6); }

        .payment-modal__info {
          padding: 18px 24px 6px;
          text-align: center;
        }
        .payment-modal__fee-name {
          font-size: 14px;
          color: var(--gray-500, #6b7280);
          margin-bottom: 6px;
        }
        .payment-modal__amount {
          font-size: 32px;
          font-weight: 800;
          color: #0066FF;
          letter-spacing: -0.5px;
        }

        .payment-modal__qr-wrap {
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 12px 24px;
        }
        .payment-modal__qr-box {
          display: flex;
          align-items: center;
          justify-content: center;
          background: #ffffff;
          border-radius: 12px;
          border: 2px solid #e5e7eb;
          padding: 6px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.06);
        }
        .payment-modal__qr {
          width: 220px;
          height: 220px;
          border-radius: 12px;
          border: 3px solid #e5e7eb;
        }
        .payment-modal__qr-hint {
          font-size: 12px;
          color: var(--gray-400, #9ca3af);
          margin-top: 8px;
          text-align: center;
        }

        .payment-modal__timer-row {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 10px 24px;
          font-size: 13px;
          color: var(--gray-500, #6b7280);
        }
        .payment-modal__timer-text {
          display: flex;
          align-items: center;
          gap: 4px;
        }
        .payment-modal__spinner {
          display: inline-block;
          width: 16px;
          height: 16px;
          border: 2px solid #e5e7eb;
          border-top-color: #0066FF;
          border-radius: 50%;
          animation: spin .7s linear infinite;
          flex-shrink: 0;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        .payment-modal__link-btn {
          display: block;
          margin: 6px 24px 20px;
          text-align: center;
          font-size: 13px;
        }

        .payment-modal__success {
          text-align: center;
          padding: 40px 24px;
        }
        .payment-modal__success .success-icon { font-size: 56px; margin-bottom: 12px; }
        .payment-modal__success h3 { font-size: 20px; font-weight: 700; margin-bottom: 8px; color: #10b981; }
        .payment-modal__success p { color: var(--gray-500, #6b7280); font-size: 14px; }
      `}</style>
    </>
  );
}
