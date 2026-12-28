export interface Layout {
  nav: boolean;
  panel: boolean;
  serialHeight: number;
}

export type Fold = 'nav' | 'panel';

export const SERIAL_HEIGHT = { min: 80, max: 480, base: 150, step: 16 } as const;

export const OPEN_LAYOUT: Layout = { nav: true, panel: true, serialHeight: SERIAL_HEIGHT.base };

export function clampSerialHeight(height: unknown): number {
  if (typeof height !== 'number' || !Number.isFinite(height)) return SERIAL_HEIGHT.base;
  return Math.round(Math.min(SERIAL_HEIGHT.max, Math.max(SERIAL_HEIGHT.min, height)));
}

export function dragSerialHeight(shownHeight: number, draggedDown: number, chosenHeight = shownHeight): number {
  const next = clampSerialHeight(shownHeight - draggedDown);
  return next < shownHeight ? next : Math.max(chosenHeight, next);
}

export function stepSerialHeight(shownHeight: number, direction: 1 | -1, chosenHeight = shownHeight): number {
  return dragSerialHeight(shownHeight, -direction * SERIAL_HEIGHT.step, chosenHeight);
}

export function layoutOf(saved: unknown): Layout {
  const { nav, panel, serialHeight } = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<Record<keyof Layout, unknown>>;
  return { nav: nav !== false, panel: panel !== false, serialHeight: clampSerialHeight(serialHeight) };
}
