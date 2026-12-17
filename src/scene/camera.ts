/**
 * 정사영 카메라의 확대 배율: 반지름 radius(mm)인 공이 화면의 짧은 쪽에서 fill만큼을 차지하게 해요.
 * viewWidth, viewHeight는 배율 1일 때 화면에 담기는 세계 크기(mm)예요.
 */
export function fitZoom(radius: number, viewWidth: number, viewHeight: number, fill = 0.7, min = 1, max = 4): number {
  if (radius <= 0) return max;
  const zoom = (Math.min(viewWidth, viewHeight) * fill) / (radius * 2);
  return Math.min(max, Math.max(min, zoom));
}

/**
 * 다가갈 때의 배율 범위. 이미 보던 배율(now)보다 작게는 가지 않고, most보다 크게도 가지 않아요.
 * 보던 배율이 most보다 크면 most로 물러나요. stay: 물러나지 않고 보던 배율을 지켜요 (크게 확대해서 찾은 작은 부품).
 * limit: 확대할 수 있는 끝
 */
export function zoomRange(now: number, most: number, limit: number, stay = false): { min: number; max: number } {
  const max = Math.min(stay ? Math.max(most, now) : most, limit);
  return { min: Math.min(max, now), max };
}

/** 보는 방향(보는 점에서 카메라 쪽, 길이 1)과 확대 배율 */
export interface View<D extends { x: number; y: number; z: number } = { x: number; y: number; z: number }> {
  direction: D;
  zoom: number;
}

/** 시점이 그대로인지 볼 때의 여유: 방향(라디안)과 배율(비율) */
const SAME_VIEW = 0.01;

export function isSameDirection(a: View['direction'], b: View['direction']): boolean {
  return a.x * b.x + a.y * b.y + a.z * b.z > Math.cos(SAME_VIEW);
}

export function isSameZoom(a: number, b: number): boolean {
  return Math.abs(a / b - 1) < SAME_VIEW;
}

/**
 * 설명 카드의 작은 것으로 다가가기 전에 보던 시점. 다가간 것(note)은 앱이 한 일이라, 이어서 다른 것을 볼 때는 없던 것으로 쳐요.
 * 방향과 배율을 따로 봐요. 그사이 사용자가 바꾼 것은 바꾼 그대로예요.
 * note: 다가가기 전의 시점(from)과 다가간 시점(to). 다가간 적이 없으면 null이에요. now: 지금 시점
 */
export function beforeNote<V extends View>(note: { from: V; to: V } | null, now: V): Pick<V, 'direction' | 'zoom'> {
  return {
    direction: note && isSameDirection(note.to.direction, now.direction) ? note.from.direction : now.direction,
    zoom: note && isSameZoom(note.to.zoom, now.zoom) ? note.from.zoom : now.zoom,
  };
}

/** 천천히 출발해서 천천히 멈춰요 (0~1). */
export function ease(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/** NDC(-1~1) 좌표를 캔버스의 CSS 픽셀 좌표로 바꿔요. y는 아래로 갈수록 커져요. */
export function ndcToScreen(x: number, y: number, width: number, height: number): { x: number; y: number } {
  return { x: (x * 0.5 + 0.5) * width, y: (-y * 0.5 + 0.5) * height };
}

/**
 * 장면이 남은 자리에 다 들어오는 축척(mm/px). 클수록 작게 보여요.
 * content는 처음 시점에서 본 장면의 크기(mm), free는 카드에 가려지지 않은 자리(px)예요.
 * 가장자리에 여백을 조금 두고(좁은 자리에서는 여백도 줄어요), closest보다 가까이 다가가지는 않아요.
 */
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

/**
 * 가려진 가장자리(px) 때문에 그림을 밀어야 하는 거리(px). 양수면 앞쪽(왼쪽·위쪽)이 더 가려진 거예요.
 * 가려진 자리를 다 쓰지 못할 때(남은 자리에 아래 한계가 있을 때)는 두 쪽을 같은 비율로 줄여요.
 */
export function insetShift(before: number, after: number, hidden: number): number {
  const sum = before + after;
  if (sum <= 0) return 0;
  return ((before - after) * Math.min(1, hidden / sum)) / 2;
}

/**
 * 세로축(y) 둘레로 돌려요. angle(라디안)이 양수면 위에서 볼 때 시계 반대 방향이에요
 * (z축이 x축 쪽으로 가요). 높이(y)와 축까지의 거리는 그대로예요.
 */
export function orbitY(x: number, z: number, angle: number): { x: number; z: number } {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x * cos + z * sin, z: z * cos - x * sin };
}

/**
 * 키를 누르고 있는 동안의 확대 배율: 1초에 rate배씩 커지고(direction이 음수면 작아지고), min~max를 벗어나지 않아요.
 * dt: 흐른 시간(ms)
 */
export function steerZoom(zoom: number, direction: number, dt: number, rate: number, min: number, max: number): number {
  const next = zoom * Math.pow(rate, (direction * dt) / 1000);
  return Math.min(max, Math.max(min, next));
}

/**
 * 가려진 것을 찾아 시점을 들어 올릴 때의 한 걸음과 끝 (내려다보는 각도, 라디안).
 * 끝은 거의 똑바로 위예요. USB 포트에 바짝 붙은 부품은 그만큼 올려야 보여요. 똑바로 위에서는 도는 방향이 없어져서 조금 남겨요.
 */
const LIFT = { step: Math.PI / 18, top: (Math.PI * 88) / 180 } as const;

/**
 * 가려진 것이 보일 때까지, 보는 방향을 위에서 내려다보는 쪽으로 조금씩 들어 올려요. 도는 방향은 그대로예요.
 * 이미 보이거나 끝까지 올려도 가려져 있으면 받은 방향을 그대로 돌려줘요.
 * direction: 보는 점에서 카메라 쪽. hidden: 그 방향에서 볼 때 가려지는지
 */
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
