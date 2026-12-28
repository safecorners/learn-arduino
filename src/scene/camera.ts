export function fitZoom(radius: number, viewWidth: number, viewHeight: number, fill = 0.7, min = 1, max = 4): number {
  if (radius <= 0) return max;
  const zoom = (Math.min(viewWidth, viewHeight) * fill) / (radius * 2);
  return Math.min(max, Math.max(min, zoom));
}

export function zoomRange(now: number, most: number, limit: number, stay = false): { min: number; max: number } {
  const max = Math.min(stay ? Math.max(most, now) : most, limit);
  return { min: Math.min(max, now), max };
}

export interface View<D extends { x: number; y: number; z: number } = { x: number; y: number; z: number }> {
  direction: D;
  zoom: number;
}

const SAME_VIEW = 0.01;

export function isSameDirection(a: View['direction'], b: View['direction']): boolean {
  return a.x * b.x + a.y * b.y + a.z * b.z > Math.cos(SAME_VIEW);
}

export function isSameZoom(a: number, b: number): boolean {
  return Math.abs(a / b - 1) < SAME_VIEW;
}

export function beforeNote<V extends View>(note: { from: V; to: V } | null, now: V): Pick<V, 'direction' | 'zoom'> {
  return {
    direction: note && isSameDirection(note.to.direction, now.direction) ? note.from.direction : now.direction,
    zoom: note && isSameZoom(note.to.zoom, now.zoom) ? note.from.zoom : now.zoom,
  };
}

export function ease(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export function ndcToScreen(x: number, y: number, width: number, height: number): { x: number; y: number } {
  return { x: (x * 0.5 + 0.5) * width, y: (-y * 0.5 + 0.5) * height };
}

export function fitScale(
  content: { width: number; height: number },
  freeWidth: number,
  freeHeight: number,
  closest = 0.12,
  pad = { x: 22, y: 30 },
): number {
  const width = Math.max(1, freeWidth - 2 * Math.min(pad.x, freeWidth * 0.06));
  const height = Math.max(1, freeHeight - 2 * Math.min(pad.y, freeHeight * 0.08));
  return Math.max(content.width / width, content.height / height, closest);
}

export function insetShift(before: number, after: number, hidden: number): number {
  const sum = before + after;
  if (sum <= 0) return 0;
  return ((before - after) * Math.min(1, hidden / sum)) / 2;
}

export function orbitY(x: number, z: number, angle: number): { x: number; z: number } {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x * cos + z * sin, z: z * cos - x * sin };
}

export function steerZoom(zoom: number, direction: number, dt: number, rate: number, min: number, max: number): number {
  const next = zoom * Math.pow(rate, (direction * dt) / 1000);
  return Math.min(max, Math.max(min, next));
}

const LIFT = { step: Math.PI / 18, top: (Math.PI * 88) / 180 } as const;

export function liftUntil<D extends { x: number; y: number; z: number }>(
  direction: D,
  hidden: (direction: { x: number; y: number; z: number }) => boolean,
): D | { x: number; y: number; z: number } {
  if (!hidden(direction)) return direction;
  const around = Math.atan2(direction.x, direction.z);
  const from = Math.atan2(direction.y, Math.hypot(direction.x, direction.z));
  for (let angle = from + LIFT.step; angle < LIFT.top + LIFT.step; angle += LIFT.step) {
    const up = Math.min(angle, LIFT.top);
    const lifted = { x: Math.cos(up) * Math.sin(around), y: Math.sin(up), z: Math.cos(up) * Math.cos(around) };
    if (up > from && !hidden(lifted)) return lifted;
  }
  return direction;
}
