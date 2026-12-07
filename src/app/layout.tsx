import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: { default: '아두이노 랩 — 3D로 배우는 아두이노', template: '%s · 아두이노 랩' },
  description: '3D 보드 위에서 회로를 보고 값을 바꿔 가며 아두이노를 배우는 인터랙티브 수업',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
