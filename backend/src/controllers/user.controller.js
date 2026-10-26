const userService = require('../services/user.service');

class UserController {
  async getAll(req, res, next) {
    try {
      const { role, status, search, page, limit, branchId } = req.query;
      const result = await userService.getAll(req.tenant.id, { role, status, search, page, limit, branchId });
      res.json(result);
    } catch (err) { next(err); }
  }

  async getById(req, res, next) {
    try {
      const user = await userService.getById(req.tenant.id, parseInt(req.params.id));
      if (!user) return res.status(404).json({ message: 'User not found' });
      res.json(user);
    } catch (err) { next(err); }
  }

  async create(req, res, next) {
    try {
      const user = await userService.create(req.tenant.id, req.body, req.user);
      res.status(201).json(user);
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ message: 'Email hoặc số điện thoại đã tồn tại' });
      }
      next(err);
    }
  }

  async update(req, res, next) {
    try {
      const userId = parseInt(req.params.id);
      const isSelf = Number(req.user.id) === userId;

      if (isSelf) {
        const nextIsActive = req.body.isActive ?? req.body.is_active;
        if (nextIsActive === false || nextIsActive === 'false' || nextIsActive === 0 || nextIsActive === '0') {
          return res.status(400).json({ message: 'Không thể tự khoá chính tài khoản đang đăng nhập' });
        }
        // Admin không thể tự gỡ quyền admin của chính mình
        if (Array.isArray(req.body.roles) && !req.body.roles.includes('admin')) {
          return res.status(400).json({ message: 'Không thể tự gỡ quyền admin của chính tài khoản đang đăng nhập' });
        }
      }

      // C2 FIX: Người dùng không phải admin không được sửa tài khoản của Admin
      const targetUser = await userService.getById(req.tenant.id, userId);
      if (!targetUser) return res.status(404).json({ message: 'User not found' });
      if ((targetUser.roles || []).includes('admin') && !req.user.roles.includes('admin')) {
        return res.status(403).json({ message: 'Chỉ Quản trị viên (Admin) mới có quyền chỉnh sửa tài khoản Admin' });
      }

      // Người dùng không phải admin không được thay đổi roles của bất kỳ ai (kể cả chính mình)
      if (Array.isArray(req.body.roles) && !req.user.roles.includes('admin')) {
        return res.status(403).json({ message: 'Không có quyền thay đổi vai trò người dùng' });
      }

      const user = await userService.update(req.tenant.id, userId, req.body, req.user);
      if (!user) return res.status(404).json({ message: 'User not found' });
      res.json(user);
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ message: 'Email hoặc số điện thoại đã tồn tại' });
      }
      next(err);
    }
  }

  async toggleStatus(req, res, next) {
    try {
      const userId = parseInt(req.params.id);
      if (Number(req.user.id) === userId) {
        return res.status(400).json({ message: 'Không thể tự khoá chính tài khoản đang đăng nhập' });
      }

      const user = await userService.getById(req.tenant.id, userId);
      if (!user) return res.status(404).json({ message: 'User not found' });
      // C2 FIX: Chặn khóa tài khoản admin nếu người gọi không phải admin
      if ((user.roles || []).includes('admin') && !req.user.roles.includes('admin')) {
        return res.status(403).json({ message: 'Chỉ Quản trị viên mới có quyền khoá tài khoản Admin' });
      }
      const updated = await userService.update(req.tenant.id, userId, {
        ...user, isActive: !user.is_active
      }, req.user);
      res.json(updated);
    } catch (err) { next(err); }
  }

  async delete(req, res, next) {
    try {
      const userId = parseInt(req.params.id);
      if (Number(req.user.id) === userId) {
        return res.status(400).json({ message: 'Không thể xoá chính tài khoản đang đăng nhập' });
      }

      const target = await userService.getById(req.tenant.id, userId);
      if (!target) return res.status(404).json({ message: 'User not found' });
      if ((target.roles || []).includes('admin') && !req.user.roles.includes('admin')) {
        return res.status(403).json({ message: 'Không thể xoá tài khoản Quản trị viên' });
      }

      const deleted = await userService.delete(req.tenant.id, userId, req.user);
      if (!deleted) return res.status(404).json({ message: 'User not found' });
      res.json({ message: 'Xoá tài khoản thành công' });
    } catch (err) { next(err); }
  }

  async resetPassword(req, res, next) {
    try {
      const userId = parseInt(req.params.id);
      const result = await userService.resetPassword(req.tenant.id, userId, req.body?.password, req.user);
      if (!result) return res.status(404).json({ message: 'User not found' });
      res.json({ message: 'Đã đặt lại mật khẩu', temporaryPassword: result.temporaryPassword });
    } catch (err) { next(err); }
  }

  async changePassword(req, res, next) {
    try {
      const { oldPassword, newPassword } = req.body;
      const result = await userService.changePassword(req.tenant.id, req.user.id, oldPassword, newPassword);
      res.json(result);
    } catch (err) { next(err); }
  }
}

module.exports = new UserController();