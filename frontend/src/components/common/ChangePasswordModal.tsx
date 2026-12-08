import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Lock, KeyRound } from 'lucide-react';
import { Modal } from './index';
import { usersApi } from '../../api';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ isOpen, onClose }) => {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword) {
      return toast.error('Vui lòng nhập mật khẩu hiện tại');
    }
    if (!newPassword || newPassword.length < 6) {
      return toast.error('Mật khẩu mới phải có ít nhất 6 ký tự');
    }
    if (newPassword !== confirmPassword) {
      return toast.error('Xác nhận mật khẩu mới không khớp');
    }

    setLoading(true);
    try {
      await usersApi.changePassword(oldPassword, newPassword);
      toast.success('Đổi mật khẩu thành công!');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || 'Không thể đổi mật khẩu');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title="Đổi mật khẩu"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
            Huỷ
          </button>
          <button type="submit" form="change-password-form" className="btn btn-primary" disabled={loading}>
            {loading ? 'Đang lưu...' : 'Lưu mật khẩu mới'}
          </button>
        </>
      }
    >
      <form id="change-password-form" onSubmit={handleSubmit} style={{ display: 'grid', gap: 14 }}>
        <div className="form-group">
          <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <KeyRound size={14} /> Mật khẩu hiện tại <span style={{ color: 'var(--danger)' }}>*</span>
          </label>
          <input
            type="password"
            className="form-input"
            placeholder="Nhập mật khẩu đang dùng"
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
            disabled={loading}
            required
            autoComplete="current-password"
          />
        </div>

        <div className="form-group">
          <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Lock size={14} /> Mật khẩu mới <span style={{ color: 'var(--danger)' }}>*</span>
          </label>
          <input
            type="password"
            className="form-input"
            placeholder="Tối thiểu 6 ký tự"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            disabled={loading}
            required
            minLength={6}
            autoComplete="new-password"
          />
        </div>

        <div className="form-group">
          <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Lock size={14} /> Xác nhận mật khẩu mới <span style={{ color: 'var(--danger)' }}>*</span>
          </label>
          <input
            type="password"
            className="form-input"
            placeholder="Nhập lại mật khẩu mới"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={loading}
            required
            minLength={6}
            autoComplete="new-password"
          />
        </div>
      </form>
    </Modal>
  );
};

export default ChangePasswordModal;
