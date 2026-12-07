'use client';

import type { PinMode } from '@/lessons/types';
import { useStore, type Store } from '@/lib/store';

export interface PinState {
  level: number;
  mode: PinMode;
}
/** 핀 이름 → 상태. 처음 쓰인 순서대로 보여 줘요. */
export type PinStates = Record<string, PinState>;
export const NO_PINS: PinStates = {};

function describe({ level, mode }: PinState): string {
  if (mode === 'digital') return level ? 'HIGH' : 'LOW';
  if (mode === 'pwm') return `PWM ${Math.round(level * 255)}`;
  // Servo 라이브러리의 펄스 길이: 0° = 0.544ms, 180° = 2.4ms
  if (mode === 'servo') return `${Math.round(level * 180)}° · ${(0.544 + level * 1.856).toFixed(2)} ms`;
  return `${(level * 5).toFixed(2)} V`;
}

/** 3D 화면 위에 핀 상태를 보여 줘요. */
export function PinReadout({ pins }: { pins: Store<PinStates> }) {
  const states = useStore(pins);
  return (
    <ul className="pin-readout" id="pin-readout" aria-label="핀 상태" aria-live="polite">
      {Object.entries(states).map(([name, state]) => (
        <li key={name} data-on={state.level > 0} data-mode={state.mode}>
          <b>{name}</b>
          <span className="meter">
            <i style={{ width: `${(state.level * 100).toFixed(1)}%` }} />
          </span>
          <span>{describe(state)}</span>
        </li>
      ))}
    </ul>
  );
}
