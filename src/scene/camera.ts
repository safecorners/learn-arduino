export function fitZoom(
  radius: number,
  unzoomedWidth: number,
  unzoomedHeight: number,
  fillRatio = 0.7,
  minZoom = 1,
  maxZoom = 4,
): number {
  if (radius <= 0) return maxZoom;
  const zoom = (Math.min(unzoomedWidth, unzoomedHeight) * fillRatio) / (radius * 2);
  return Math.min(maxZoom, Math.max(minZoom, zoom));
}

export function approachZoomRange(
  currentZoom: number,
  maxZoom: number,
  zoomLimit: number,
  keepIfCloser = false,
): { min: number; max: number } {
  const max = Math.min(keepIfCloser ? Math.max(maxZoom, currentZoom) : maxZoom, zoomLimit);
  return { min: Math.min(max, currentZoom), max };
}

export type DirectionToCamera = { x: number; y: number; z: number };

export interface View<D extends DirectionToCamera = DirectionToCamera> {
  direction: D;
  zoom: number;
}

const SAME_VIEW_TOLERANCE = 0.01;

export function isSameDirection(a: DirectionToCamera, b: DirectionToCamera): boolean {
  return a.x * b.x + a.y * b.y + a.z * b.z > Math.cos(SAME_VIEW_TOLERANCE);
}

export function isSameZoom(a: number, b: number): boolean {
  return Math.abs(a / b - 1) < SAME_VIEW_TOLERANCE;
}

export function beforeNote<V extends View>(noteApproach: { from: V; to: V } | null, current: V): Pick<V, 'direction' | 'zoom'> {
  return {
    direction:
      noteApproach && isSameDirection(noteApproach.to.direction, current.direction)
        ? noteApproach.from.direction
        : current.direction,
    zoom: noteApproach && isSameZoom(noteApproach.to.zoom, current.zoom) ? noteApproach.from.zoom : current.zoom,
  };
}

export function easeInOut(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export function ndcToScreen(x: number, y: number, width: number, height: number): { x: number; y: number } {
  return { x: (x * 0.5 + 0.5) * width, y: (-y * 0.5 + 0.5) * height };
}

export function fitMmPerPx(
  content: { width: number; height: number },
  freeWidthPx: number,
  freeHeightPx: number,
  closestMmPerPx = 0.12,
  maxPadPx = { x: 22, y: 30 },
): number {
  const widthPx = Math.max(1, freeWidthPx - 2 * Math.min(maxPadPx.x, freeWidthPx * 0.06));
  const heightPx = Math.max(1, freeHeightPx - 2 * Math.min(maxPadPx.y, freeHeightPx * 0.08));
  return Math.max(content.width / widthPx, content.height / heightPx, closestMmPerPx);
}

export function insetShift(leftOrTop: number, rightOrBottom: number, taken: number): number {
  const sum = leftOrTop + rightOrBottom;
  if (sum <= 0) return 0;
  return ((leftOrTop - rightOrBottom) * Math.min(1, taken / sum)) / 2;
}

export function orbitY(x: number, z: number, angle: number): { x: number; z: number } {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x * cos + z * sin, z: z * cos - x * sin };
}

export function steerZoom(zoom: number, direction: number, dt: number, factorPerSecond: number, min: number, max: number): number {
  const next = zoom * Math.pow(factorPerSecond, (direction * dt) / 1000);
  return Math.min(max, Math.max(min, next));
}

const LIFT_STEP_RAD = Math.PI / 18;
const NEARLY_OVERHEAD_RAD = (Math.PI * 88) / 180;

export function liftUntil<D extends DirectionToCamera>(
  direction: D,
  isHidden: (direction: DirectionToCamera) => boolean,
): D | DirectionToCamera {
  if (!isHidden(direction)) return direction;
  const azimuth = Math.atan2(direction.x, direction.z);
  const startElevation = Math.atan2(direction.y, Math.hypot(direction.x, direction.z));
  for (let next = startElevation + LIFT_STEP_RAD; next < NEARLY_OVERHEAD_RAD + LIFT_STEP_RAD; next += LIFT_STEP_RAD) {
    const elevation = Math.min(next, NEARLY_OVERHEAD_RAD);
    const lifted = {
      x: Math.cos(elevation) * Math.sin(azimuth),
      y: Math.sin(elevation),
      z: Math.cos(elevation) * Math.cos(azimuth),
    };
    if (elevation > startElevation && !isHidden(lifted)) return lifted;
  }
  return direction;
}
