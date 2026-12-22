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
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <path d="M15 3l6 6-4 4-6-6z" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 3l6 6L10 20l-7 1 1-7zM12 6l6 6M13 21h8" />
    </g>
  </>
);

export const BoDeIcon = createSvgIcon(
  'BoDeIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <rect x="8" y="2" width="13" height="16" rx="2" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="8" y="2" width="13" height="16" rx="2" />
      <path d="M5 6H4v14a2 2 0 0 0 2 2h11v-1M12 7h5M12 11h5" />
    </g>
  </>
);

export const CaiDatIcon = createSvgIcon(
  'CaiDatIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <circle cx="15" cy="6" r="3" />
      <circle cx="8" cy="12" r="3" />
      <circle cx="17" cy="18" r="3" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h9M18 6h3M3 12h2M11 12h10M3 18h11M20 18h1" />
      <circle cx="15" cy="6" r="3" />
      <circle cx="8" cy="12" r="3" />
      <circle cx="17" cy="18" r="3" />
    </g>
  </>
);

export const ChamAiIcon = createSvgIcon(
  'ChamAiIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <path d="M11 4q1.5 6.5 8 8-6.500 1.500-8 8-1.500-6.500-8-8 6.500-1.500 8-8z" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4q1.500 6.500 8 8-6.500 1.500-8 8-1.500-6.500-8-8 6.500-1.500 8-8zM19 2v5M16.500 4.500h5M19.500 19v.01" />
    </g>
  </>
);

export const ChiPhiIcon = createSvgIcon(
  'ChiPhiIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <circle cx="10" cy="14" r="8" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 10A8 8 0 1 1 10 6M10 6v8h8M14 10l7-7M15 3h6v6" />
    </g>
  </>
);

export const CoSoIcon = createSvgIcon(
  'CoSoIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <path d="M3 10 12 3l9 7v11H3z" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10 12 3l9 7v11H3zM9 21v-6a3 3 0 0 1 6 0v6" />
      <circle cx="12" cy="9" r="1" />
    </g>
  </>
);

export const DangXuatIcon = createSvgIcon(
  'DangXuatIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <circle cx="12" cy="13" r="9" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 6a9 9 0 1 0 10 0M12 2v10" />
    </g>
  </>
);

export const DashboardIcon = createSvgIcon(
  'DashboardIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <path d="M12 4a9 9 0 0 1 9 9v5H3v-5a9 9 0 0 1 9-9z" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 18v-5a9 9 0 0 1 18 0v5zM12 14l4-4" />
      <circle cx="12" cy="14" r="1" />
    </g>
  </>
);

export const DiemDanhIcon = createSvgIcon(
  'DiemDanhIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <circle cx="9" cy="8" r="4" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="8" r="4" />
      <path d="M2 21a7 6 0 0 1 11-4.5M14 18l3 3 5-6" />
    </g>
  </>
);

export const DoiMatKhauIcon = createSvgIcon(
  'DoiMatKhauIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <rect x="4" y="10" width="16" height="12" rx="3" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="10" width="16" height="12" rx="3" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3M8 16h.01M12 16h.01M16 16h.01" />
    </g>
  </>
);

export const DoiTrungTamIcon = createSvgIcon(
  'DoiTrungTamIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <rect x="3" y="3" width="8" height="8" rx="2" />
      <rect x="13" y="13" width="8" height="8" rx="2" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="8" height="8" rx="2" />
      <rect x="13" y="13" width="8" height="8" rx="2" />
      <path d="M14 5h3a2 2 0 0 1 2 2v3M17 8l2 2 2-2M10 19H7a2 2 0 0 1-2-2v-3M3 16l2-2 2 2" />
    </g>
  </>
);

export const GiaoVienIcon = createSvgIcon(
  'GiaoVienIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <rect x="9" y="3" width="12" height="10" rx="2" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 6V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-6M13 7h4" />
      <circle cx="6" cy="10" r="3" />
      <path d="M2 21v-1a4 4 0 0 1 4-4h1a4 4 0 0 0 4-4l2-1" />
      <path d="M11 21v-4" />
    </g>
  </>
);

export const HocPhiIcon = createSvgIcon(
  'HocPhiIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <rect x="2" y="6" width="17" height="14" rx="3" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 6V5a2 2 0 0 0-2.500-2L4 6" />
      <rect x="2" y="6" width="20" height="15" rx="3" />
      <path d="M22 11h-5a2.500 2.500 0 0 0 0 5h5" />
    </g>
  </>
);

export const HocVienIcon = createSvgIcon(
  'HocVienIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <path d="M12 2 21 6l-9 4-9-4z" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2 21 6l-9 4-9-4zM21 6v4M8 9v3a4 4 0 0 0 8 0V9M4 22a8 6 0 0 1 16 0" />
    </g>
  </>
);

export const KyThiIcon = createSvgIcon(
  'KyThiIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <circle cx="12" cy="14" r="8" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="14" r="8" />
      <path d="M9 2h6M12 2v4M12 14l3-3M19 7l1.5-1.5" />
    </g>
  </>
);

export const LichHocIcon = createSvgIcon(
  'LichHocIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <path d="M3 9V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v2z" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="17" rx="3" />
      <path d="M3 9h18M8 2v4M16 2v4M7 13h4M13 17h4" />
    </g>
  </>
);

export const LichSuIcon = createSvgIcon(
  'LichSuIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <rect x="3" y="3" width="18" height="18" rx="5" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 13h4l3-8 5 15 3-9 1 2h4" />
    </g>
  </>
);

export const LopHocIcon = createSvgIcon(
  'LopHocIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <rect x="3" y="3" width="18" height="12" rx="2" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="12" rx="2" />
      <path d="M7 8h7M7 11h4" />
      <circle cx="6" cy="20" r="1.5" />
      <circle cx="12" cy="20" r="1.5" />
      <circle cx="18" cy="20" r="1.5" />
    </g>
  </>
);

export const MauHocPhiIcon = createSvgIcon(
  'MauHocPhiIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <path d="M3 12V3h9l10 10-9 9z" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12V3h9l10 10-9 9L3 12z" />
      <circle cx="7.500" cy="7.500" r="1.500" />
      <path d="M10 14l4-4M13 17l4-4" />
    </g>
  </>
);

export const NganHangIcon = createSvgIcon(
  'NganHangIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <ellipse cx="12" cy="5" rx="8" ry="3" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M10 12.5a2 2 0 1 1 2.8 1.8q-.8.4-.8 1.4M12 18.5v.01" />
    </g>
  </>
);

export const NhanVienIcon = createSvgIcon(
  'NhanVienIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <rect x="5" y="5" width="14" height="17" rx="3" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="5" width="14" height="17" rx="3" />
      <path d="M10 2h4v5h-4zM8.5 18a3.5 3 0 0 1 7 0" />
      <circle cx="12" cy="11.5" r="2" />
    </g>
  </>
);

export const TaiKhoanIcon = createSvgIcon(
  'TaiKhoanIcon',
  <>
    <g fill="currentColor" fillOpacity=".28" stroke="none">
      <circle cx="12" cy="12" r="10" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="9.5" r="3" />
      <path d="M6 19a6.5 5 0 0 1 12 0" />
    </g>
  </>
);
