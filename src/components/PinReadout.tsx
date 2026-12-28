'use client';

import { useStore, type Store } from '@/lib/store';

export type PinLevels = Record<string, number>;
export const NO_PINS: PinLevels = {};

export function PinReadout({ pins }: { pins: Store<PinLevels> }) {
  const levels = useStore(pins);
  return (
    <ul className="pin-readout" id="pin-readout" aria-label="핀 상태" aria-live="polite">
      {Object.entries(levels).map(([name, level]) => (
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
