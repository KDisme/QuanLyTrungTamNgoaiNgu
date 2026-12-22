import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { DangXuatIcon, DoiMatKhauIcon /* , DoiTrungTamIcon */ } from '../icons/AppIcons';
import { useAuth } from '../../hooks/useAuth';
import { notificationsApi } from '../../api';
import { useUnreadNotificationCount } from '../../hooks/useUnreadNotificationCount';
import { useNotificationStream } from '../../hooks/useNotificationStream';
import { getPrimaryRole, ROLE_LABELS, ROLE_NAV, ROLE_PORTAL_NAMES } from '../../config/roleConfig';
import { ChangePasswordModal, Modal } from '../common';

function getInitials(name: string) {
  return name.split(' ').filter(Boolean).map(w => w[0]).slice(-2).join('').toUpperCase();
}

function getAvatarColor(name: string) {
  const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#f97316'];
  let hash = 0;
  for (const c of name) hash = c.charCodeAt(0) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

export default function Sidebar() {
  const { user, tenantName, tenantSlug, logout } = useAuth();
  const navigate = useNavigate();
  const role = getPrimaryRole(user?.roles);
  const navGroups = ROLE_NAV[role];
  const [unreadCount, setUnreadCount] = useUnreadNotificationCount();
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // useEffect(() => {
  //   const hasNotificationsNav = navGroups.some((group) => group.items.some((item) => item.to.endsWith('notifications')));
  //   if (!hasNotificationsNav) return;
  //   const fetchUnread = () => {
  //     notificationsApi.unreadCount().then((res) => setUnreadCount(res.data.unreadCount || 0)).catch(() => {});
  //   };
  //   fetchUnread();
  //   const interval = setInterval(fetchUnread, 30000);      // Polling 30 giây
  //   return () => clearInterval(interval);
  // }, [navGroups]);

  const hasNotificationsNav = navGroups.some((group) => group.items.some((item) => item.to.endsWith('notifications')));

  useEffect(() => {
    if (!hasNotificationsNav) return;
    notificationsApi.unreadCount().then((res) => setUnreadCount(res.data.unreadCount || 0)).catch(() => {});
  }, [hasNotificationsNav]);

  useNotificationStream((payload) => {
    if (!hasNotificationsNav) return;
    setUnreadCount((prev) => prev + 1);
    // Tuỳ chọn: hiện toast ngay khi có thông báo mới
    // toast.success(payload.title);
  });

  const handleLogout = () => {
    logout();
    navigate(`/${tenantSlug}/login`);
  };

  const base = `/${tenantSlug}`;

  return (
    <aside className={`sidebar sidebar-${role}`}>
      <div className="sidebar-header">
        <div className="sidebar-logo">
          {tenantName?.[0] || 'T'}
        </div>
        <div style={{ overflow: 'hidden' }}>
          <div className="sidebar-title">{tenantName || 'Trung Tâm'}</div>
          <div className="sidebar-portal-name">{ROLE_PORTAL_NAMES[role]}</div>
        </div>
      </div>

      <div className={`portal-badge role-${role}`}>{ROLE_LABELS[role]}</div>

      <nav className="sidebar-nav">
        {navGroups.map(group => (
          <div key={group.section}>
            <div className="nav-section-label">{group.section}</div>
            {group.items.map(item => (
              <NavLink
                key={item.to}
                to={`${base}/${item.to}`}
                className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
              >
                <item.icon size={16} />
                {item.label}
                {item.to.endsWith('notifications') && unreadCount > 0 && (
                  <span style={{
                    marginLeft: 'auto', background: 'var(--danger)', color: '#fff', borderRadius: 999,
                    fontSize: 11, fontWeight: 700, padding: '1px 7px', minWidth: 18, textAlign: 'center',
                  }}>{unreadCount > 99 ? '99+' : unreadCount}</span>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-user" onClick={() => setShowLogoutConfirm(true)} title="Đăng xuất">
          <div
            className="user-avatar"
            style={{ background: getAvatarColor(user?.fullName || 'U'), width: 32, height: 32 }}
          >
            {getInitials(user?.fullName || 'U')}
          </div>
          <div className="user-info" style={{ flex: 1, minWidth: 0 }}>
            <div className="user-name">{user?.fullName}</div>
            <div className="user-role">{ROLE_LABELS[role]}</div>
          </div>
          <DangXuatIcon size={14} style={{ color: '#ef4444', flexShrink: 0 }} />
        </div>
        <button
          type="button"
          onClick={() => setShowChangePassword(true)}
          style={{
            marginTop: 8,
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '7px 10px',
            borderRadius: 6,
            border: '1px solid rgba(255,255,255,0.12)',
            background: 'rgba(255,255,255,0.06)',
            color: '#cbd5e1',
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(59, 130, 246, 0.2)';
            e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.4)';
            e.currentTarget.style.color = '#bfdbfe';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
            e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)';
            e.currentTarget.style.color = '#cbd5e1';
          }}
        >
          <DoiMatKhauIcon size={13} />
          Đổi mật khẩu
        </button>
        {/* <button
          type="button"
          onClick={() => setShowLogoutConfirm(true)}
          style={{
            marginTop: 8,
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '7px 10px',
            borderRadius: 6,
            border: '1px solid rgba(255,255,255,0.12)',
            background: 'rgba(255,255,255,0.06)',
            color: '#cbd5e1',
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(239, 68, 68, 0.2)';
            e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.4)';
            e.currentTarget.style.color = '#fecaca';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
            e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)';
            e.currentTarget.style.color = '#cbd5e1';
          }}
        >
          <DoiTrungTamIcon size={13} />
          Đổi trung tâm khác (Portal)
        </button> */}
      </div>
      <ChangePasswordModal isOpen={showChangePassword} onClose={() => setShowChangePassword(false)} />
      {showLogoutConfirm && (
        <Modal
          title="Xác nhận đăng xuất"
          onClose={() => setShowLogoutConfirm(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setShowLogoutConfirm(false)}>
                Hủy
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  setShowLogoutConfirm(false);
                  handleLogout();
                }}
              >
                Đăng xuất
              </button>
            </>
          }
        >
          <p style={{ margin: 0, color: 'var(--gray-700)', fontSize: 14 }}>
            Bạn có chắc chắn muốn đăng xuất khỏi hệ thống không?
          </p>
        </Modal>
      )}
    </aside>
  );
}
