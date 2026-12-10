import type { ReactNode } from 'react';
import type { IconName } from '@/lessons/types';

/** 부품 그림: 24×24 칸에 선으로 그려요. 색은 글자색을 따라가요. */
const PATHS: Record<IconName, ReactNode> = {
  board: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 9H1.5v4H3M7 8.5h7M7 15.5h5" />
      <rect x="14.5" y="11" width="3.5" height="3.5" rx="0.6" />
    </>
  ),
  chip: (
    <>
      <rect x="7" y="7" width="10" height="10" rx="1.5" />
      <path d="M10 7V4M14 7V4M10 20v-3M14 20v-3M7 10H4M7 14H4M20 10h-3M20 14h-3" />
    </>
  ),
  usb: (
    <>
      <rect x="6" y="9" width="12" height="11" rx="2" />
      <path d="M9 9V4h6v5M11 6.5h.01M13 6.5h.01" />
    </>
  ),
  jack: (
    <>
      <rect x="4" y="6" width="13" height="12" rx="2" />
      <circle cx="10.5" cy="12" r="2.6" />
      <path d="M17 10h3v4h-3" />
    </>
  ),
  pins: (
    <>
      <rect x="3" y="8" width="18" height="8" rx="1.5" />
      <path d="M7 12h.01M10.3 12h.01M13.7 12h.01M17 12h.01" />
    </>
  ),
  analog: <path d="M2.5 12c2-6 4.5-6 6.5 0s4.500 6 6.500 0 3.500-5 6-2" />,
  power: <path d="M13 3 6 13.500h5L10.500 21l7.500-11h-5z" />,
  reset: (
    <>
      <path d="M5 12a7 7 0 1 1 2.200 5.100" />
      <path d="M5 17.500V13h4.500" />
    </>
  ),
  led: (
    <>
      <path d="M7.500 14V9.500a4.500 4.500 0 0 1 9 0V14z" />
      <path d="M6 14h12M10 14v7M14 14v5" />
    </>
  ),
  traffic: (
    <>
      <rect x="7.500" y="2.500" width="9" height="19" rx="3" />
      <circle cx="12" cy="7" r="1.600" />
      <circle cx="12" cy="12" r="1.600" />
      <circle cx="12" cy="17" r="1.600" />
    </>
  ),
  sensor: (
    <>
      <circle cx="12" cy="12" r="3.600" />
      <path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M5.600 18.400l1.800-1.800M16.600 7.400l1.800-1.800" />
    </>
  ),
  knob: (
    <>
      <circle cx="12" cy="12" r="7.500" />
      <path d="M12 12 16 7.500" />
      <circle cx="12" cy="12" r="1.200" />
    </>
  ),
  servo: (
    <>
      <rect x="4" y="9" width="12" height="10" rx="1.500" />
      <path d="M2 12h2M16 12h2" />
      <circle cx="10" cy="9" r="2.200" />
      <path d="M11.600 7.400 20 4.500" />
    </>
  ),
  button: (
    <>
      <rect x="4" y="9" width="16" height="11" rx="2" />
      <path d="M8 9V7.500a1.500 1.500 0 0 1 1.500-1.500h5A1.500 1.500 0 0 1 16 7.500V9M12 3v1" />
    </>
  ),
  sonar: (
    <>
      <rect x="2" y="7" width="20" height="10" rx="1.5" />
      <circle cx="7.5" cy="12" r="3" />
      <circle cx="16.5" cy="12" r="3" />
      <path d="M9 17v3M11 17v3M13 17v3M15 17v3" />
    </>
  ),
  buzzer: (
    <>
      <circle cx="9" cy="12" r="6" />
      <circle cx="9" cy="12" r="1" />
      <path d="M17 8.5a5 5 0 0 1 0 7M19.5 6a8.500 8.500 0 0 1 0 12" />
    </>
  ),
  battery: (
    <>
      <rect x="3" y="7" width="16" height="10" rx="1.5" />
      <path d="M19 10.500h2v3h-2M7 12h3M8.500 10.500v3M13 12h3" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  states: (
    <>
      <circle cx="6.500" cy="12" r="3.500" />
      <circle cx="17.500" cy="12" r="3.500" />
      <path d="M9 9.200q3-3 6 0M15 14.800q-3 3-6 0M13.300 7.700l1.700 1.500-2 .6M10.700 16.300l-1.700-1.500 2-.6" />
    </>
  ),
  breadboard: (
    <>
      <rect x="2.500" y="5" width="19" height="14" rx="1.500" />
      <path d="M2.500 12h19M6.500 8.500h.01M10.200 8.500h.01M13.800 8.500h.01M17.500 8.500h.01M6.500 15.500h.01M10.200 15.500h.01M13.800 15.500h.01M17.500 15.500h.01" />
    </>
  ),
};

/** 이름표와 조작 카드에 쓰는 작은 그림. 꾸밈이라 읽기 도구에는 알리지 않아요. */
export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
