import React from 'react';

export type AppIconProps = React.SVGProps<SVGSVGElement> & {
  size?: number | string;
};

function createSvgIcon(displayName: string, content: React.ReactNode) {
  const Icon: React.FC<AppIconProps> = ({ size = 24, ...props }) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      {...props}
    >
      {content}
    </svg>
  );
  Icon.displayName = displayName;
  return Icon;
}

export const BaiTapIcon = createSvgIcon(
  'BaiTapIcon',
  <>
    <path fill="#34d399" d="M2 11L12 2l10 9h-3v11H5V11z" />
    <path fill="#fde047" d="M8 19l1-4 6-6 3 3-6 6z" />
  </>
);

export const BoDeIcon = createSvgIcon(
  'BoDeIcon',
  <>
    <path fill="#fb923c" d="M2 4h8l3 3h9v14H2z" />
    <rect x="5" y="9" width="14" height="9" rx="1.5" fill="#fff" />
    <path fill="#fde047" d="M2 12h20v9H2z" />
  </>
);

export const CaiDatIcon = createSvgIcon(
  'CaiDatIcon',
  <>
    <path d="M5 19l9-9" fill="none" stroke="#38bdf8" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <path fill="#38bdf8" d="M13 3a6 6 0 0 1 4-1l-3 3 1 4 4 1 3-3a6 6 0 0 1-8 7l-6-6c-1-2 2-5 5-5z" />
  </>
);

export const ChamAiIcon = createSvgIcon(
  'ChamAiIcon',
  <>
    <rect x="3" y="7" width="18" height="14" rx="5" fill="#a78bfa" />
    <path d="M12 7V3M1 12v4M23 12v4" fill="none" stroke="#a78bfa" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="12" cy="3" r="2" fill="#f87171" />
    <circle cx="8.5" cy="13" r="2.5" fill="#fff" />
    <circle cx="15.5" cy="13" r="2.5" fill="#fff" />
    <path d="M9 18h6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </>
);

export const ChiPhiIcon = createSvgIcon(
  'ChiPhiIcon',
  <>
    <path fill="#38bdf8" d="M11 13V3a10 10 0 1 0 10 10z" />
    <path fill="#f87171" d="M14 10V1a9 9 0 0 1 9 9z" />
  </>
);

export const CoSoIcon = createSvgIcon(
  'CoSoIcon',
  <>
    <path fill="#f87171" d="M12 23S4 14.5 4 9a8 8 0 0 1 16 0c0 5.500-8 14-8 14z" />
    <circle cx="12" cy="9" r="3.5" fill="#fff" />
  </>
);

export const DangXuatIcon = createSvgIcon(
  'DangXuatIcon',
  <>
    <rect x="3" y="2" width="11" height="20" rx="1.5" fill="#fb923c" />
    <circle cx="11" cy="12" r="1.5" fill="#fff" />
    <path d="M13 12h9M18 8l4 4-4 4" fill="none" stroke="#f87171" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </>
);

export const DashboardIcon = createSvgIcon(
  'DashboardIcon',
  <>
    <path fill="#38bdf8" d="M12 1c5 3 6 9 4 15H8C6 10 7 4 12 1z" />
    <circle cx="12" cy="8" r="2.5" fill="#fff" />
    <path fill="#f87171" d="M8 11l-4 4v4l4-3zM16 11l4 4v4l-4-3z" />
    <path fill="#fb923c" d="M9 17h6l-3 6z" />
  </>
);

export const DiemDanhIcon = createSvgIcon(
  'DiemDanhIcon',
  <>
    <rect x="8" y="2" width="8" height="9" rx="4" fill="#34d399" />
    <path fill="#34d399" d="M5 10h14l1 7H4z" />
    <rect x="3" y="19" width="18" height="3" rx="1.5" fill="#fff" />
  </>
);

export const DoiMatKhauIcon = createSvgIcon(
  'DoiMatKhauIcon',
  <>
    <path fill="#34d399" d="M12 1l9 4v6c0 6-4 10-9 12-5-2-9-6-9-12V5z" />
    <path d="M8 12l3 3 5-6" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </>
);

export const DoiTrungTamIcon = createSvgIcon(
  'DoiTrungTamIcon',
  <>
    <path d="M12 2v20" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <path fill="#38bdf8" d="M4 4h14l4 3.500-4 3.500H4z" />
    <path fill="#a78bfa" d="M20 13H6l-4 3.500L6 20h14z" />
  </>
);

export const GiaoVienIcon = createSvgIcon(
  'GiaoVienIcon',
  <>
    <path fill="#f87171" d="M12 7c4-3 10-1 9 6s-5 11-9 8c-4 3-8-1-9-8s5-9 9-6z" />
    <path d="M12 7V3" fill="none" stroke="#fb923c" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <path fill="#34d399" d="M13 4c2-3 5-3 6-2-1 3-4 3-6 2z" />
  </>
);

export const HocPhiIcon = createSvgIcon(
  'HocPhiIcon',
  <>
    <rect x="3" y="17" width="13" height="4" rx="2" fill="#fde047" />
    <rect x="3" y="12" width="13" height="4" rx="2" fill="#fde047" />
    <rect x="3" y="7" width="13" height="4" rx="2" fill="#fde047" />
    <circle cx="17" cy="15" r="6" fill="#fb923c" />
    <path d="M17 12v6" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </>
);

export const HocVienIcon = createSvgIcon(
  'HocVienIcon',
  <>
    <path d="M9 6V3h6v3" fill="none" stroke="#a78bfa" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="4" y="5" width="16" height="17" rx="6" fill="#a78bfa" />
    <rect x="7" y="13" width="10" height="6" rx="2" fill="#fde047" />
    <path d="M8 9h8" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </>
);

export const KyThiIcon = createSvgIcon(
  'KyThiIcon',
  <>
    <path fill="#fde047" d="M6 3h12v6a6 6 0 0 1-12 0z" />
    <path d="M6 5H3q0 5 5 6M18 5h3q0 5-5 6" fill="none" stroke="#fde047" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="10" y="14" width="4" height="5" rx="1.5" fill="#fb923c" />
    <rect x="6" y="18" width="12" height="4" rx="1.5" fill="#fb923c" />
  </>
);

export const LichHocIcon = createSvgIcon(
  'LichHocIcon',
  <>
    <path fill="#38bdf8" d="M6 3h12c0 5-3 7-4 9 1 2 4 4 4 9H6c0-5 3-7 4-9-1-2-4-4-4-9z" />
    <path fill="#fde047" d="M9 19q3-6 6 0zM9 7h6l-3 4z" />
    <path d="M4 2.500h16M4 21.500h16" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </>
);

export const LichSuIcon = createSvgIcon(
  'LichSuIcon',
  <>
    <ellipse cx="7" cy="8" rx="3.5" ry="5" fill="#38bdf8" />
    <circle cx="7" cy="15" r="2" fill="#38bdf8" />
    <ellipse cx="17" cy="6" rx="3.5" ry="5" fill="#34d399" />
    <circle cx="17" cy="13" r="2" fill="#34d399" />
  </>
);

export const LopHocIcon = createSvgIcon(
  'LopHocIcon',
  <>
    <path fill="#fde047" d="M12 2a7 7 0 0 1 7 7v6l2 3H3l2-3V9a7 7 0 0 1 7-7z" />
    <path fill="#fb923c" d="M9 20h6a3 3 0 0 1-6 0z" />
  </>
);

export const MauHocPhiIcon = createSvgIcon(
  'MauHocPhiIcon',
  <>
    <path fill="#a78bfa" d="M9 3h6a3 3 0 0 1-1 5v5h6v5H4v-5h6V8a3 3 0 0 1-1-5z" />
    <rect x="3" y="20" width="18" height="3" rx="1.5" fill="#fde047" />
  </>
);

export const NganHangIcon = createSvgIcon(
  'NganHangIcon',
  <>
    <circle cx="12" cy="9" r="8" fill="#fde047" />
    <rect x="8" y="15" width="8" height="6" rx="1.5" fill="#94a3b8" />
    <rect x="10" y="21" width="4" height="2" rx="1.5" fill="#94a3b8" />
    <path d="M9 8l3 3 3-3M12 11v5" fill="none" stroke="#fb923c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </>
);

export const NhanVienIcon = createSvgIcon(
  'NhanVienIcon',
  <>
    <rect x="3" y="9" width="14" height="12" rx="4" fill="#fb923c" />
    <path d="M17 12h1a3 3 0 0 1 0 6h-2" fill="none" stroke="#fb923c" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M7 6q2-1.5 0-4M12 6q2-1.5 0-4" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </>
);

export const TaiKhoanIcon = createSvgIcon(
  'TaiKhoanIcon',
  <>
    <circle cx="8" cy="12" r="7" fill="#fde047" />
    <circle cx="7" cy="12" r="2.5" fill="#1e293b" />
    <path d="M14 12h8M19 12v5M22 12v3" fill="none" stroke="#fde047" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </>
);
