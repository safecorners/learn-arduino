import type { SimIO } from '../lessons/types';
import type { DeviceSpec, Footprint, Lead, Leg } from './types';

export function fakeDevice(leads: Lead[], legs: Leg[] = []): DeviceSpec<null> {
  const footprint: Footprint = { leads, legs, intro: '' };
  return {
    footprint: () => footprint,
    create: () => ({ handle: null, reset() {}, build: () => null }),
  };
}

export function recordIO() {
  const logs: string[] = [];
  const lines: { snippet: string | null; nth: number }[] = [];
  const pins: { name: string; level: number }[] = [];
  const io: SimIO = {
    log: (text) => logs.push(text),
    highlight: (snippet, nth = 0) => lines.push({ snippet, nth }),
    pin: (name, level) => pins.push({ name, level }),
  };
  return { io, logs, lines, pins };
}
