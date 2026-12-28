'use client';

import { useStore, type Store } from '@/lib/store';

export type PinStates = Record<string, number>;
export const NO_PINS: PinStates = {};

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
