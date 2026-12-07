/** 점퍼선 색. 빨강은 5V, 검정은 GND에만 써요. */
export const WIRE_COLORS = {
  red: { color: '#d93b30', name: '빨강' },
  black: { color: '#25272c', name: '검정' },
  orange: { color: '#f08a24', name: '주황' },
  yellow: { color: '#e7c21c', name: '노랑' },
  green: { color: '#2fa35a', name: '초록' },
  blue: { color: '#2f6fd6', name: '파랑' },
  white: { color: '#e9ecef', name: '흰색' },
} as const;

export type WireColor = keyof typeof WIRE_COLORS;
