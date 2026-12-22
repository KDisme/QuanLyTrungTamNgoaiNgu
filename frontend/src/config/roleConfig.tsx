import React from 'react';
import { Bell } from 'lucide-react';
import {
  BaiTapIcon,
  BoDeIcon,
  CaiDatIcon,
  ChamAiIcon,
  ChiPhiIcon,
  CoSoIcon,
  DashboardIcon,
  DiemDanhIcon,
  GiaoVienIcon,
  HocPhiIcon,
  HocVienIcon,
  KyThiIcon,
  LichHocIcon,
  LichSuIcon,
  LopHocIcon,
  MauHocPhiIcon,
  NganHangIcon,
  NhanVienIcon,
  TaiKhoanIcon,
} from '../components/icons/AppIcons';

export type RoleType = 'admin' | 'staff' | 'teacher' | 'student';

export type NavItem = {
  to: string;
  label: string;
  icon: React.ElementType;
};

export type NavGroup = {
  section: string;
  items: NavItem[];
};

export const ROLE_PRIORITY: RoleType[] = ['admin', 'staff', 'teacher', 'student'];

export const ROLE_LABELS: Record<RoleType, string> = {
  admin: 'Admin',
  staff: 'Nhân viên',
  teacher: 'Giáo viên',
  student: 'Học viên',
};

export const ROLE_PORTAL_NAMES: Record<RoleType, string> = {
  admin: 'Admin Portal',
  staff: 'Staff Portal',
  teacher: 'Teacher Portal',
  student: 'Student Portal',
};

export function getPrimaryRole(roles?: string[] | null): RoleType {
  const matched = ROLE_PRIORITY.find(role => roles?.includes(role));
  return matched || 'student';
}

export function getRoleHome(tenantSlug?: string | null, roles?: string[] | null) {
  const slug = tenantSlug || localStorage.getItem('tenantSlug') || '';
  const role = getPrimaryRole(roles);
  return `/${slug}/${role}/dashboard`;
}

export const ROLE_NAV: Record<RoleType, NavGroup[]> = {
  admin: [
    { section: 'TỔNG QUAN', items: [{ to: 'admin/dashboard', label: 'Dashboard tổng', icon: DashboardIcon }] },
    {
      section: 'NHÂN SỰ',
      items: [
        { to: 'admin/teachers', label: 'Giáo viên', icon: GiaoVienIcon },
        { to: 'admin/staff', label: 'Nhân viên', icon: NhanVienIcon },
        { to: 'admin/students', label: 'Học viên', icon: HocVienIcon },
        { to: 'admin/users', label: 'Tài khoản', icon: TaiKhoanIcon },
      ],
    },
    {
      section: 'ĐÀO TẠO',
      items: [
        { to: 'admin/branches', label: 'Cơ sở & Phòng học', icon: CoSoIcon },
        { to: 'admin/classes', label: 'Lớp học', icon: LopHocIcon },
        { to: 'admin/schedules', label: 'Lịch học', icon: LichHocIcon },
        { to: 'admin/attendance', label: 'Điểm danh', icon: DiemDanhIcon },
      ],
    },
    {
      section: 'THI THỬ',
      items: [
        { to: 'admin/exam-questions', label: 'Ngân hàng câu hỏi', icon: NganHangIcon },
        { to: 'admin/exam-sets', label: 'Bộ đề thi', icon: BoDeIcon },
        { to: 'admin/mock-exams', label: 'Kỳ thi thử', icon: KyThiIcon },
        { to: 'admin/ai-grading-trial', label: 'Thử nghiệm chấm AI', icon: ChamAiIcon },
        { to: 'admin/homework', label: 'Bài tập về nhà', icon: BaiTapIcon },
      ],
    },
    // {
    //   section: 'TÀI CHÍNH',
    //   items: [
    //     { to: 'admin/tuition', label: 'Quản lý học phí', icon: HocPhiIcon },
    //     { to: 'admin/expenses', label: 'Quản lý chi phí', icon: ChiPhiIcon },
    //     { to: 'admin/fee-templates', label: 'Mẫu học phí', icon: MauHocPhiIcon },
    //   ],
    // },
    {
      section: 'HỆ THỐNG',
      items: [
        { to: 'admin/activity-logs', label: 'Lịch sử hoạt động', icon: LichSuIcon },
        { to: 'admin/settings', label: 'Cài đặt hệ thống', icon: CaiDatIcon },
      ],
    },
  ],
  staff: [
    { section: 'TỔNG QUAN', items: [{ to: 'staff/dashboard', label: 'Việc hôm nay', icon: DashboardIcon }] },
    {
      section: 'VẬN HÀNH',
      items: [
        { to: 'staff/students', label: 'Học viên', icon: HocVienIcon },
        { to: 'staff/classes', label: 'Ghi danh / lớp học', icon: LopHocIcon },
        { to: 'staff/schedules', label: 'Lịch học', icon: LichHocIcon },
        { to: 'staff/attendance', label: 'Theo dõi điểm danh', icon: DiemDanhIcon },
      ],
    },
    {
      section: 'THI THỬ',
      items: [
        { to: 'staff/exam-questions', label: 'Ngân hàng câu hỏi', icon: NganHangIcon },
        { to: 'staff/exam-sets', label: 'Bộ đề thi', icon: BoDeIcon },
        { to: 'staff/mock-exams', label: 'Kỳ thi thử', icon: KyThiIcon },
      ],
    },
    // {
    //   section: 'TÀI CHÍNH',
    //   items: [
    //     { to: 'staff/tuition', label: 'Thu học phí', icon: HocPhiIcon },
    //     { to: 'staff/fee-templates', label: 'Mẫu học phí', icon: MauHocPhiIcon },
    //   ],
    // },
  ],
  teacher: [
    { section: 'TỔNG QUAN', items: [{ to: 'teacher/dashboard', label: 'Dashboard giáo viên', icon: DashboardIcon }] },
    {
      section: 'GIẢNG DẠY',
      items: [
        { to: 'teacher/my-classes', label: 'Lớp của tôi', icon: LopHocIcon },
        { to: 'teacher/my-schedule', label: 'Lịch dạy', icon: LichHocIcon },
        { to: 'teacher/attendance', label: 'Điểm danh', icon: DiemDanhIcon },
      ],
    },
    {
      section: 'ĐÁNH GIÁ',
      items: [
        { to: 'teacher/exam-questions', label: 'Ngân hàng câu hỏi', icon: NganHangIcon },
        { to: 'teacher/grading', label: 'Thi thử / chấm bài', icon: KyThiIcon },
        { to: 'teacher/ai-grading-trial', label: 'Thử nghiệm chấm AI', icon: ChamAiIcon },
        { to: 'teacher/homework', label: 'Bài tập về nhà', icon: BaiTapIcon },
      ],
    },
    { section: 'CÁ NHÂN', items: [{ to: 'teacher/profile', label: 'Hồ sơ cá nhân', icon: TaiKhoanIcon }] },
  ],
  student: [
    { section: 'TỔNG QUAN', items: [{ to: 'student/dashboard', label: 'Trang chủ học viên', icon: DashboardIcon }] },
    {
      section: 'HỌC TẬP',
      items: [
        { to: 'student/my-classes', label: 'Lớp học của tôi', icon: LopHocIcon },
        { to: 'student/my-schedule', label: 'Lịch học', icon: LichHocIcon },
        { to: 'student/my-attendance', label: 'Điểm danh của tôi', icon: DiemDanhIcon },
        // { to: 'student/my-fees', label: 'Học phí của tôi', icon: HocPhiIcon },
      ],
    },
    {
      section: 'THI THỬ',
      items: [
        { to: 'student/mock-exams', label: 'Thi thử', icon: KyThiIcon },
        { to: 'student/homework', label: 'Bài tập về nhà', icon: BaiTapIcon },
      ],
    },
    {
      section: 'CÁ NHÂN',
      items: [
        { to: 'student/notifications', label: 'Thông báo', icon: Bell },
        { to: 'student/profile', label: 'Hồ sơ cá nhân', icon: TaiKhoanIcon },
      ],
    },
  ],
};
