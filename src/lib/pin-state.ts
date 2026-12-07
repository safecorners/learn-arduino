import type { PinMode } from '@/lessons/types';

export interface PinState {
  /** 0~1. 디지털은 0 또는 1, PWM은 켜져 있는 시간의 비율, 아날로그는 전압/5V, 서보는 각도/180이에요. */
  level: number;
  mode: PinMode;
}

/** 핀 표시에 적는 글 (예: HIGH, PWM 100 · 39%, 2.50 V) */
export function describePin({ level, mode }: PinState): string {
  if (mode === 'digital') return level ? 'HIGH' : 'LOW';
  // analogWrite의 값(0~255)과, 그 값에서 핀이 켜져 있는 시간의 비율
  if (mode === 'pwm') return `PWM ${Math.round(level * 255)} · ${Math.round(level * 100)}%`;
  // Servo 라이브러리의 펄스 길이: 0° = 0.544ms, 180° = 2.4ms
  if (mode === 'servo') return `${Math.round(level * 180)}° · ${(0.544 + level * 1.856).toFixed(2)} ms`;
  return `${(level * 5).toFixed(2)} V`;
}
