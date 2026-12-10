import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#f6efe2"/>' +
  '<circle cx="16" cy="16" r="10.5" fill="none" stroke="#1f7f77" stroke-width="3"/><circle cx="16" cy="16" r="4.5" fill="#1f7f77"/></svg>';

export const metadata: Metadata = {
  title: { default: '아두이노 랩 — 3D로 배우는 아두이노', template: '%s · 아두이노 랩' },
  description: '3D 보드 위에서 회로를 보고 값을 바꿔 가며 아두이노를 배우는 인터랙티브 수업',
  // 탭 아이콘: 머리글의 ◎ 표시. 파일(app/icon.svg)로 두면 Next가 만드는 타입 검사 파일이 쓰지 않는 import로 걸려서, 글로 넣어요.
  icons: { icon: `data:image/svg+xml,${encodeURIComponent(ICON)}` },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
