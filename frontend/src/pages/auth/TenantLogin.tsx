import React, { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { GraduationCap, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { GoogleLogin } from '@react-oauth/google';
import { authApi } from '../../api';
import { useAuth } from '../../hooks/useAuth';
import { getRoleHome } from '../../config/roleConfig';
import toast from 'react-hot-toast';

export default function TenantLogin() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const [identifier, setIdentifier] = useState(tenantSlug === 'demo' ? 'demo@gmail.com' : '');
  const [password, setPassword] = useState(tenantSlug === 'demo' ? 'demo@123' : '');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  // Try to get tenant name from previous steps
  const tenantName = localStorage.getItem('tenantName') || tenantSlug;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier || !password) { toast.error('Vui lòng nhập đầy đủ thông tin'); return; }
    setLoading(true);
    try {
      const res = await authApi.login(tenantSlug!, identifier, password);
      const { token, user } = res.data;
      const tName = tenantName || tenantSlug!;
      login(token, user, tenantSlug!, tName);
      toast.success(`Chào mừng, ${user.fullName}!`);
      navigate(getRoleHome(tenantSlug!, user.roles));
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse: any) => {
    setLoading(true);
    try {
      const res = await authApi.googleLogin(tenantSlug!, credentialResponse.credential);
      const { token, user } = res.data;
      login(token, user, tenantSlug!, tenantName || tenantSlug!);
      toast.success(`Chào mừng, ${user.fullName}!`);
      navigate(getRoleHome(tenantSlug!, user.roles));
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Đăng nhập Google thất bại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div className="login-card">
          <div style={{ marginBottom: 12 }}>
            <Link
              to="/portal/login"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                color: '#64748b',
                fontSize: 13,
                textDecoration: 'none',
                fontWeight: 500,
              }}
            >
              <ArrowLeft size={16} />
              Quay lại chọn trung tâm khác
            </Link>
          </div>

          <div className="login-logo" style={{ background: '#2563eb' }}>
            <GraduationCap size={26} />
          </div>
          <h2 style={{ textAlign: 'center', fontSize: 20, fontWeight: 700, marginBottom: 2 }}>
            {tenantName || 'Trung Tâm'}
          </h2>
          <p style={{ textAlign: 'center', color: 'var(--gray-500)', fontSize: 13, marginBottom: 24 }}>
            Đăng nhập để tiếp tục
          </p>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Email hoặc số điện thoại <span className="required">*</span></label>
              <input
                className="form-input"
                placeholder="Email hoặc SĐT"
                value={identifier}
                onChange={e => setIdentifier(e.target.value)}
                autoFocus
              />
            </div>
            <div className="form-group">
              <label className="form-label">Mật khẩu <span className="required">*</span></label>
              <div style={{ position: 'relative' }}>
                <input
                  className="form-input"
                  type={showPw ? 'text' : 'password'}
                  placeholder="Nhập mật khẩu"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  style={{ paddingRight: 40 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--gray-400)' }}
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <button
              className="btn btn-primary"
              type="submit"
              disabled={loading}
              style={{ width: '100%', justifyContent: 'center', padding: '10px', fontSize: 14, marginTop: 4 }}
            >
              {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>
          </form>

          {/* Google Login separator */}
          <div style={{ textAlign: 'center', margin: '20px 0 12px', color: '#94a3b8', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
            hoặc
            <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => toast.error('Đăng nhập Google thất bại')}
              useOneTap={false}
              width="370"
              text="signin_with"
              locale="vi"
            />
          </div>

          <div style={{ textAlign: 'center', marginTop: 16, fontSize: 13, color: '#64748b' }}>
            Chưa có tài khoản?{' '}
            <Link to="/register" style={{ color: '#4f46e5', fontWeight: 600, textDecoration: 'none' }}>
              Đăng ký trung tâm mới
            </Link>
          </div>

          <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid #e2e8f0', textAlign: 'center' }}>
            <button
              type="button"
              onClick={() => navigate('/portal/login')}
              className="btn btn-secondary"
              style={{
                width: '100%',
                justifyContent: 'center',
                padding: '9px',
                fontSize: 13,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                color: '#334155'
              }}
            >
              <ArrowLeft size={15} />
              Đăng nhập trung tâm khác (Portal)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
