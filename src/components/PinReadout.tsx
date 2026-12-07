'use client';

import type { CSSProperties } from 'react';
import { describePin, type PinState } from '@/lib/pin-state';
import { useStore, type Store } from '@/lib/store';

export type { PinState };
/** 핀 이름 → 상태. 처음 쓰인 순서대로 보여 줘요. */
export type PinStates = Record<string, PinState>;
export const NO_PINS: PinStates = {};

/**
 * 핀 하나의 막대예요. PWM 핀은 한 줄로 채우는 대신 "켜짐, 꺼짐"이 되풀이되는 무늬로
 * 켜져 있는 시간의 비율을 보여 줘요. 실제 시간축은 아니고(Uno의 한 주기는 약 2ms) 비율을 나타낸 그림이에요.
 */
function Meter({ level, mode }: PinState) {
  if (mode === 'pwm') return <span className="meter" style={{ '--duty': level.toFixed(3) } as CSSProperties} />;
  return (
    <span className="meter">
      <i style={{ width: `${(level * 100).toFixed(1)}%` }} />
    </span>
  );
}

/** 3D 화면 위에 핀 상태를 보여 줘요. */
export function PinReadout({ pins }: { pins: Store<PinStates> }) {
  const states = useStore(pins);
  return (
    <ul className="pin-readout" id="pin-readout" aria-label="핀 상태" aria-live="polite">
      {Object.entries(states).map(([name, state]) => (
        <li key={name} data-on={state.level > 0} data-mode={state.mode}>
          <b>{name}</b>
          <Meter {...state} />
          <span>{describePin(state)}</span>
        </li>
      ))}
    </ul>
  );
}
