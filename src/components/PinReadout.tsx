'use client';

import { useStore, type Store } from '@/lib/store';

/** 핀 이름 → 내보내는 값 (HIGH면 1, LOW면 0). 처음 쓰인 순서대로 보여 줘요. */
export type PinStates = Record<string, number>;
export const NO_PINS: PinStates = {};

/** 3D 화면 위에 핀 상태를 보여 줘요. */
export function PinReadout({ pins }: { pins: Store<PinStates> }) {
  const states = useStore(pins);
  return (
    <ul className="pin-readout" id="pin-readout" aria-label="핀 상태" aria-live="polite">
      {Object.entries(states).map(([name, level]) => (
        <li key={name} data-on={level > 0}>
          <b>{name}</b>
          <span className="meter">
            <i style={{ width: `${level * 100}%` }} />
          </span>
          <span>{level ? 'HIGH' : 'LOW'}</span>
        </li>
      ))}
    </ul>
  );
}
