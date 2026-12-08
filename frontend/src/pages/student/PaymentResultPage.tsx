import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { payosApi } from '../../api';

/**
 * PaymentResultPage — trang kết quả thanh toán
 * PayOS redirect về: /:tenantSlug/student/payment/result?orderCode=xxx&status=PAID
 */
export default function PaymentResultPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { tenantSlug } = useAuth();
  const [checking, setChecking] = useState(true);
  const [finalStatus, setFinalStatus] = useState<'paid' | 'cancelled' | 'unknown'>('unknown');

  const orderCode = searchParams.get('orderCode');
  const statusParam = searchParams.get('status'); // PAID | CANCELLED

  useEffect(() => {
    if (!orderCode) {
      setChecking(false);
      setFinalStatus('unknown');
      return;
    }
    // Kiểm tra DB để xác nhận chắc chắn (không chỉ tin URL param)
    payosApi.getOrderStatus(parseInt(orderCode))
      .then(res => {
        const dbStatus = res.data?.status;
        if (dbStatus === 'paid') setFinalStatus('paid');
        else if (dbStatus === 'cancelled' || dbStatus === 'expired') setFinalStatus('cancelled');
        else if (statusParam === 'PAID') setFinalStatus('paid');
        else setFinalStatus('cancelled');
      })
      .catch(() => {
        setFinalStatus(statusParam === 'PAID' ? 'paid' : 'cancelled');
      })
      .finally(() => setChecking(false));
  }, [orderCode, statusParam]);

  const goBack = () => navigate(`/${tenantSlug}/student/my-fees`);

  if (checking) {
    return (
      <div style={styles.wrap}>
        <div style={styles.card}>
          <div style={styles.spinner} />
          <p style={{ color: '#6b7280', marginTop: 16 }}>Đang xác nhận thanh toán…</p>
        </div>
      </div>
    );
  }

  if (finalStatus === 'paid') {
    return (
      <div style={styles.wrap}>
        <div style={styles.card}>
          <div style={{ fontSize: 72 }}>✅</div>
          <h1 style={{ ...styles.title, color: '#10b981' }}>Thanh toán thành công!</h1>
          <p style={styles.desc}>
            Học phí của bạn đã được ghi nhận.<br />
            {orderCode && <span style={{ fontSize: 12, color: '#9ca3af' }}>Mã đơn: #{orderCode}</span>}
          </p>
          <button id="btn-back-fees" className="btn btn-primary" style={styles.btn} onClick={goBack}>
            Về trang học phí
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.wrap}>
      <div style={styles.card}>
        <div style={{ fontSize: 72 }}>❌</div>
        <h1 style={{ ...styles.title, color: '#ef4444' }}>Thanh toán thất bại</h1>
        <p style={styles.desc}>
          Giao dịch bị huỷ hoặc đã hết hạn.<br />
          Bạn có thể thử lại từ trang học phí.
          {orderCode && (
            <>
              <br />
              <span style={{ fontSize: 12, color: '#9ca3af' }}>Mã đơn: #{orderCode}</span>
            </>
          )}
        </p>
        <button id="btn-retry-fees" className="btn btn-primary" style={styles.btn} onClick={goBack}>
          Thử lại
        </button>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  wrap: {
    minHeight: '70vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    background: 'var(--surface, #fff)',
    borderRadius: 24,
    boxShadow: '0 8px 40px rgba(0,0,0,0.10)',
    padding: '48px 40px',
    textAlign: 'center',
    maxWidth: 420,
    width: '100%',
    animation: 'fadeUp .4s ease',
  },
  title: {
    fontSize: 24,
    fontWeight: 700,
    margin: '16px 0 8px',
  },
  desc: {
    color: '#6b7280',
    lineHeight: 1.6,
    marginBottom: 28,
  },
  btn: {
    padding: '12px 32px',
    fontSize: 15,
    borderRadius: 12,
  },
  spinner: {
    width: 48,
    height: 48,
    border: '4px solid #e5e7eb',
    borderTopColor: '#0066FF',
    borderRadius: '50%',
    animation: 'spin .7s linear infinite',
    margin: '0 auto',
  },
};
