export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/**
 * 화면에서 무엇이 차지하는 자리: 네모, 또는 볼록한 다각형(꼭짓점을 한 방향으로 돌며 적어요).
 * 비스듬히 놓인 판은 네모로 보면 빈 모서리까지 차지한 것이 되므로 다각형으로 적어요.
 */
export type Shape = Rect | readonly Point[];

/** 이름표 하나: 3D 화면에서 가리키는 점(px)과 이름표의 크기(px) */
export interface CalloutItem {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** 가리키는 것이 화면에서 차지하는 자리. 이름표가 이 자리를 덮지 않게 해요. */
  body?: Shape;
  /** 보드나 브레드보드처럼 큰 바탕인지. 가까이에 빈 종이가 없으면 이름표가 올라와도 돼요. */
  backdrop?: boolean;
  /** 되도록 비워 둘 자리. 보드 위의 한 부분이라면 보드 전체예요. */
  keepOff?: Shape;
  /** 자리가 모자라 다른 이름표를 밀어내게 되면 이 이름표를 놓지 않아요. */
  yields?: boolean;
}

export interface CalloutArea {
  width: number;
  height: number;
  /** 화면 가장자리와 이름표 사이 */
  margin: number;
  /** 이름표를 놓지 않을 자리 (핀 표시, 도구 막대, 배선 안내) */
  blocked: readonly Rect[];
  /** 되도록 덮지 않을 자리 (점퍼선이 지나는 곳) */
  avoid?: readonly Rect[];
  /** 덮지 않을 부품의 자리 (이름표마다 가리키는 부품이 따로 없을 때, 배선 카드) */
  shun?: readonly Shape[];
}

export interface Placed {
  id: string;
  /** 이름표의 왼쪽 위 */
  x: number;
  y: number;
}

const DOT = 10; // 점이 차지하는 자리의 반지름
/** 점을 누른 것으로 치는 원의 반지름 (px). 점 단추의 크기(.hotspot, 지름 28px)와 같아요. */
const DOT_REACH = 14;
const SPACE = 8; // 이름표와 이름표 사이
const HUG = 28; // 이만큼 안에 다른 부품이 있으면 그 부품에 붙은 이름표처럼 보여요 (px)
/** 점에서 이름표까지의 거리. 가까운 자리부터 살펴봐요. */
const REACH = [18, 44, 76, 114, 160, 214, 276, 346, 424];
/** 이보다 긴 점선은 더 꺼려요 (px) */
const FAR_LINE = 200;
/** 살펴보는 방향의 수 (한 바퀴를 고르게 나눠요) */
const TURNS = 24;
/** 비워 둘 자리(보드)에 이만큼 넘게 얹힌 이름표는 감춰요 (이름표 넓이에 대한 비율) */
const CROWDED = 0.5;

const overlap = (a: Rect, b: Rect): number => {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};
const grow = (r: Rect, by: number): Rect => ({ x: r.x - by, y: r.y - by, width: r.width + by * 2, height: r.height + by * 2 });
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

/** 다각형의 넓이 (꼭짓점이 도는 방향과 상관없이 양수) */
function polygonArea(points: readonly Point[]): number {
  let twice = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    twice += a.x * b.y - b.x * a.y;
  }
  return Math.abs(twice) / 2;
}

/** 다각형에서 한쪽(keep이 참인 쪽)만 남겨요. cut은 경계선과 만나는 점을 돌려줘요. */
function clip(points: readonly Point[], keep: (p: Point) => boolean, cut: (a: Point, b: Point) => Point): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (keep(a)) out.push(a);
    if (keep(a) !== keep(b)) out.push(cut(a, b));
  }
  return out;
}

const isRect = (shape: Shape): shape is Rect => !Array.isArray(shape);

/** 모양의 넓이 */
export function shapeArea(shape: Shape): number {
  return Math.max(isRect(shape) ? shape.width * shape.height : polygonArea(shape), 1);
}

/** 네모와 모양이 겹치는 넓이 */
export function covered(rect: Rect, shape: Shape): number {
  if (isRect(shape)) return overlap(rect, shape);
  const left = rect.x;
  const right = rect.x + rect.width;
  const top = rect.y;
  const bottom = rect.y + rect.height;
  const atX = (x: number) => (a: Point, b: Point) => ({ x, y: a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x) });
  const atY = (y: number) => (a: Point, b: Point) => ({ x: a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y), y });
  let points: Point[] = [...shape];
  points = clip(points, (p) => p.x >= left, atX(left));
  points = clip(points, (p) => p.x <= right, atX(right));
  points = clip(points, (p) => p.y >= top, atY(top));
  points = clip(points, (p) => p.y <= bottom, atY(bottom));
  return points.length < 3 ? 0 : polygonArea(points);
}

/** 점들을 둘러싸는 가장 작은 볼록한 다각형 */
export function hullOf(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length < 3) return sorted;
  const turn = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: readonly Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length >= 2 && turn(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** 볼록한 다각형을 어느 쪽으로나 by만큼 넓혀요. 귀퉁이는 둥글게 돌아가요. */
export function growHull(hull: readonly Point[], by: number): Point[] {
  const turns = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);
  return hullOf(hull.flatMap((p) => turns.map((angle) => ({ x: p.x + Math.cos(angle) * by, y: p.y + Math.sin(angle) * by }))));
}

/** from에서 to로 긋는 선이 볼록한 다각형의 둘레에 처음 닿는 곳. 닿지 않으면 to예요. */
export function enterHull(from: Point, to: Point, hull: readonly Point[]): Point {
  let first = 1;
  hull.forEach((a, i) => {
    const b = hull[(i + 1) % hull.length];
    const along = { x: to.x - from.x, y: to.y - from.y };
    const edge = { x: b.x - a.x, y: b.y - a.y };
    const turn = along.x * edge.y - along.y * edge.x;
    if (!turn) return;
    const onLine = ((a.x - from.x) * edge.y - (a.y - from.y) * edge.x) / turn;
    const onEdge = ((a.x - from.x) * along.y - (a.y - from.y) * along.x) / turn;
    if (onLine >= 0 && onLine < first && onEdge >= 0 && onEdge <= 1) first = onLine;
  });
  return first === 1 ? to : { x: from.x + (to.x - from.x) * first, y: from.y + (to.y - from.y) * first };
}

/** 이름표가 부품을 덮는 만큼의 벌점. 조금이라도 덮으면 한 칸 더 먼 자리를 고르게 해요. */
function cover(rect: Rect, body: Shape, size: number): number {
  const hidden = covered(rect, body);
  return hidden > 1 ? 40 + (900 * hidden) / Math.min(size, shapeArea(body)) : 0;
}

/** 이름표가 큰 바탕(보드, 브레드보드)을 덮는 만큼의 벌점. 다 덮으면 weight예요. */
function rest(rect: Rect, ground: Shape, size: number, weight: number): number {
  const hidden = covered(rect, ground);
  return hidden > 1 ? 24 + (weight * hidden) / size : 0;
}

/** 점이 도형 안에 있는지 */
function inside(p: Point, shape: Shape): boolean {
  if (isRect(shape)) return p.x > shape.x && p.x < shape.x + shape.width && p.y > shape.y && p.y < shape.y + shape.height;
  let hit = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const a = shape[i];
    const b = shape[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

/** 선분 ab 가운데 도형 안을 지나는 몫 (0~1, 열 곳을 살펴 어림해요) */
function through(a: Point, b: Point, shape: Shape): number {
  let count = 0;
  for (let k = 0; k < 10; k++) {
    const t = (k + 0.5) / 10;
    if (inside({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, shape)) count++;
  }
  return count / 10;
}

/** 점 p에서 선분 ab까지의 거리 */
function away(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const span = dx * dx + dy * dy;
  const t = span ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / span)) : 0;
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

/** 누른 자리(px)를 원 안에 품은 점. 원이 겹치면 가까운 점이고, 어느 원에도 들지 않으면 null이에요. */
export function dotUnder(dots: readonly (Point & { id: string })[], x: number, y: number): string | null {
  let found: string | null = null;
  let nearest = Infinity;
  for (const dot of dots) {
    const distance = Math.hypot(dot.x - x, dot.y - y);
    if (distance > DOT_REACH || distance >= nearest) continue;
    nearest = distance;
    found = dot.id;
  }
  return found;
}

/** 이름표의 테두리에서 점에 가장 가까운 곳. 점선이 여기서 시작해요. */
export function nearestOnRect(rect: Rect, x: number, y: number): Point {
  return { x: clamp(x, rect.x, rect.x + rect.width), y: clamp(y, rect.y, rect.y + rect.height) };
}

/**
 * 점을 그리지 않는 부품의 선이 끝나는 곳. 점이 있었다면 그 테두리였을 곳에서 멈춰서, 선이 작은 부품을 덮지 않아요.
 * 그보다 가까이에서 시작한 선은 시작한 곳에서 끝나요.
 */
export function beforeDot(from: Point, dot: Point): Point {
  const length = Math.hypot(from.x - dot.x, from.y - dot.y);
  if (length <= DOT) return from;
  const part = DOT / length;
  return { x: dot.x + (from.x - dot.x) * part, y: dot.y + (from.y - dot.y) * part };
}

/** 두 선분이 서로 가로지르는지 */
function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b) && side(a, b, c) !== 0 && side(c, d, a) !== 0;
}

/** 선분이 네모를 지나가는지 */
function passes(a: Point, b: Point, rect: Rect): boolean {
  const inside = (p: Point) => p.x > rect.x && p.x < rect.x + rect.width && p.y > rect.y && p.y < rect.y + rect.height;
  if (inside(a) || inside(b)) return true;
  const tl = { x: rect.x, y: rect.y };
  const tr = { x: rect.x + rect.width, y: rect.y };
  const bl = { x: rect.x, y: rect.y + rect.height };
  const br = { x: rect.x + rect.width, y: rect.y + rect.height };
  return crosses(a, b, tl, tr) || crosses(a, b, tr, br) || crosses(a, b, br, bl) || crosses(a, b, bl, tl);
}

/**
 * 이름표를 가리키는 점 가까이에 놓아요.
 * - 점 둘레를 가까운 곳부터 여러 방향으로 살펴보고, 가장 덜 나쁜 자리를 골라요.
 * - 다른 이름표나 비워 둘 자리(핀 표시, 도구 막대)와는 겹치지 않아요.
 * - 다른 점과 다른 부품을 덮는 자리, 점선이 다른 점선이나 이름표를 가로지르는 자리는 되도록 피해요.
 *   점선이 다른 점을 스치거나 이름표가 다른 점 바로 옆에 놓이면 짝을 잘못 읽게 되니 그런 자리도 피해요.
 *   보드나 브레드보드 같은 큰 바탕 위에는 올라가도 되지만, 닿는 거리에 빈 종이가 있으면 그쪽을 골라요.
 * - 위에 있는 점부터 차례로 놓아서, 같은 입력에는 늘 같은 결과가 나와요.
 */
export function layoutCallouts(items: readonly CalloutItem[], space: CalloutArea): Placed[] {
  const { width, height, margin } = space;
  const order = [...items].sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
  type Spot = { id: string; rect: Rect; from: Point; to: Point };

  /** 이미 놓인 이름표(placed)를 두고, item의 가장 덜 나쁜 자리를 찾아요. */
  const place = (item: CalloutItem, placed: readonly Spot[]): Spot => {
    const size = item.width * item.height || 1;
    const fit = (x: number, y: number): Rect => ({
      x: clamp(x, margin, width - margin - item.width),
      y: clamp(y, margin, height - margin - item.height),
      width: item.width,
      height: item.height,
    });

    let best: { rect: Rect; cost: number; from: Point } | null = null;
    for (const reach of REACH) {
      for (let turn = 0; turn < TURNS; turn++) {
        // 위쪽부터 시계 방향으로
        const angle = (turn / TURNS) * Math.PI * 2 - Math.PI / 2;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        // 이름표에서 점에 가장 가까운 곳이 점에서 reach만큼 떨어지게 놓아요.
        const rect = fit(
          item.x + dx * reach - (dx < -0.01 ? item.width : dx > 0.01 ? 0 : item.width / 2),
          item.y + dy * reach - (dy < -0.01 ? item.height : dy > 0.01 ? 0 : item.height / 2),
        );
        const from = nearestOnRect(rect, item.x, item.y);
        const length = Math.hypot(from.x - item.x, from.y - item.y);
        // 화면 끝에서 밀려 들어와 점을 덮은 자리는 쓰지 않아요.
        if (length < DOT) continue;

        let cost = length;
        // 아주 먼 이름표는 어느 점의 것인지 따라가기 어려워요. 멀수록 더 꺼려요.
        if (length > FAR_LINE) cost += (length - FAR_LINE) * 1.5;
        // 위쪽을 조금 더 좋아하고, 아래쪽을 조금 덜 좋아해요.
        cost += (dy + 1) * 9;
        const spaced = grow(rect, SPACE / 2);
        for (const other of placed) {
          if (overlap(spaced, grow(other.rect, SPACE / 2))) cost += 10_000;
          if (crosses(from, item, other.from, other.to)) cost += 420;
          // 점선이 다른 이름표 밑으로 지나가면 어디를 가리키는지 알기 어려워요.
          if (passes(from, item, other.rect) || passes(other.from, other.to, rect)) cost += 1_200;
        }
        for (const block of space.blocked) if (overlap(spaced, block)) cost += 10_000;
        for (const spot of space.avoid ?? []) if (overlap(rect, spot)) cost += 90;
        for (const part of space.shun ?? []) {
          cost += cover(rect, part, size);
          // 점선이 다른 부품을 가로지르면 그 부품을 가리키는 것처럼 보여요. 점 가까이(시작한 부품)는 봐줘요.
          const crossing = through(from, item, part);
          if (crossing > 0 && !inside(item, part)) cost += crossing * 600;
        }
        const near = grow(rect, DOT + 8);
        for (const other of items) {
          if (other.id === item.id) continue;
          const dot = { x: other.x - DOT, y: other.y - DOT, width: DOT * 2, height: DOT * 2 };
          // 다른 점을 덮으면 그 부품을 찾을 수 없어요.
          if (overlap(rect, dot)) cost += 2_400;
          // 다른 점 바로 옆에 놓이면 그 점의 이름표처럼 보여요.
          else if (overlap(near, dot)) cost += 240;
          // 점선이 다른 점을 지나가면 어느 점을 가리키는지 알 수 없어요.
          if (away(other, from, item) < DOT + 6) cost += 900;
          if (other.body) cost += other.backdrop ? rest(rect, other.body, size, 560) : cover(rect, other.body, size);
          // 다른 부품에 바짝 붙어 있으면(덮지는 않아도) 그 부품의 이름표처럼 읽혀요.
          if (other.body && !other.backdrop && covered(grow(rect, HUG), other.body) > 1) cost += 320;
          // 점선이 다른 부품을 가로지르면 그 부품을 가리키는 것처럼 보여요.
          if (other.body && !other.backdrop && !inside(item, other.body)) cost += through(from, item, other.body) * 600;
        }
        if (item.body) cost += item.backdrop ? rest(rect, item.body, size, 460) : cover(rect, item.body, size);
        if (item.keepOff) cost += rest(rect, item.keepOff, size, 360);
        if (!best || cost < best.cost) best = { rect, cost, from };
      }
    }
    // 놓을 자리가 하나도 없으면(화면이 이름표보다 작을 때) 점 위쪽에 그냥 놓아요.
    const { rect, from } = best ?? {
      rect: fit(item.x - item.width / 2, item.y - DOT - item.height),
      from: { x: item.x, y: item.y },
    };
    return { id: item.id, rect, from, to: { x: item.x, y: item.y } };
  };

  // 먼저 위에서부터 하나씩 놓아요.
  const placed: Spot[] = [];
  for (const item of order) placed.push(place(item, placed));
  // 먼저 놓인 이름표는 뒤에 올 이름표를 모르고 자리를 골랐어요. 다른 이름표를 모두 놓은 채로 하나씩 다시 골라요.
  // 한 이름표만 옮기므로 비용은 늘 줄어들고, 두 번이면 대개 더 바뀌지 않아요.
  for (let round = 0; round < 2; round++) {
    order.forEach((item, i) => {
      placed[i] = place(
        item,
        placed.filter((_, j) => j !== i),
      );
    });
  }
  untangle(order, placed, space);
  return items.map((item) => {
    const { rect } = placed.find((p) => p.id === item.id)!;
    return { id: item.id, x: rect.x, y: rect.y };
  });
}

/**
 * 보여 줄 이름표를 골라 자리와 함께 돌려줘요. 여기에 없는 이름표는 감추고 점만 남겨요(점을 누르면 설명이 나와요).
 * - 놓을 빈 자리가 없어 비워 둘 자리(보드)에 얹힌 이름표는 감춰요. 크게 확대해 보드가 3D 화면을 거의 채우면
 *   다른 부품 위에 앉아 그 부품의 이름처럼 읽혀요.
 * - 양보하는 이름표(yields)는 그것 때문에 다른 이름표가 감춰지거나 다른 점이 덮일 때 빠져요.
 *   보이는 이름표는 그것이 처음부터 없을 때와 같아요. 점은 남으니 나머지는 그 점을 비켜서 다시 놓아요.
 *   비키느라 감춰지는 이름표나 덮이는 점이 생기면 비키지 않아요.
 *   양보하는 이름표가 여럿이면 하나 때문이어도 함께 빠져요(지금은 리셋 버튼 하나뿐이에요).
 */
export function showCallouts(items: readonly CalloutItem[], space: CalloutArea): Placed[] {
  const show = (list: readonly CalloutItem[], area = space) =>
    layoutCallouts(list, area).filter((spot, i) => {
      const { width, height, keepOff } = list[i];
      return !keepOff || covered({ x: spot.x, y: spot.y, width, height }, keepOff) <= width * height * CROWDED;
    });
  const all = show(items);
  const yielding = items.filter((item) => item.yields);
  if (!yielding.length) return all;
  const others = items.filter((item) => !item.yields);
  const dotOf = ({ x, y }: CalloutItem): Rect => ({ x: x - DOT, y: y - DOT, width: DOT * 2, height: DOT * 2 });
  /** 보이는 이름표에 덮인, 양보하지 않는 이름표의 점 */
  const under = (spots: readonly Placed[]) =>
    others.filter((dot) =>
      spots.some((spot) => {
        if (spot.id === dot.id) return false;
        const { width, height } = items.find((item) => item.id === spot.id)!;
        return overlap({ x: spot.x, y: spot.y, width, height }, dotOf(dot)) > 0;
      }),
    );
  const alone = show(others);
  const before = under(alone);
  const keeps = (spots: readonly Placed[]) =>
    alone.every(({ id }) => spots.some((spot) => spot.id === id)) && under(spots).every((dot) => before.includes(dot));
  if (keeps(all)) return all;
  const clear = show(others, { ...space, blocked: [...space.blocked, ...yielding.map(dotOf)] });
  return keeps(clear) ? clear : alone;
}

/**
 * 점선이 서로 엇갈린 두 이름표의 자리를 맞바꿔요. 엇갈리면 이름표 바로 옆 부품을 그 이름으로 읽기 쉬워요.
 * 자리를 하나씩 고를 때는 엇갈림을 다른 비용과 견주다 보니 남을 수 있어서, 다 놓은 뒤에 한 번 더 풀어요.
 * 바꾼 자리가 다른 이름표나 막힌 자리, 다른 점을 덮거나 엇갈림이 줄지 않으면 바꾸지 않아요.
 */
export function untangle(
  order: readonly CalloutItem[],
  placed: { id: string; rect: Rect; from: Point; to: Point }[],
  space: CalloutArea,
): void {
  const { width, height, margin } = space;
  const tangles = (spots: readonly { from: Point; to: Point }[]) => {
    let count = 0;
    for (let i = 0; i < spots.length; i++)
      for (let j = i + 1; j < spots.length; j++) if (crosses(spots[i].from, spots[i].to, spots[j].from, spots[j].to)) count++;
    return count;
  };
  const moveTo = (item: CalloutItem, at: Rect) => {
    const rect = {
      x: clamp(at.x, margin, width - margin - item.width),
      y: clamp(at.y, margin, height - margin - item.height),
      width: item.width,
      height: item.height,
    };
    return { id: item.id, rect, from: nearestOnRect(rect, item.x, item.y), to: { x: item.x, y: item.y } };
  };
  const clear = (index: number, spots: readonly { rect: Rect; from: Point; to: Point }[], skip: number) => {
    const { rect, from, to } = spots[index];
    if (Math.hypot(from.x - to.x, from.y - to.y) < DOT) return false;
    const spaced = grow(rect, SPACE / 2);
    if (space.blocked.some((block) => overlap(spaced, block))) return false;
    for (let k = 0; k < spots.length; k++) {
      if (k === index) continue;
      const dot = { x: spots[k].to.x - DOT, y: spots[k].to.y - DOT, width: DOT * 2, height: DOT * 2 };
      if (overlap(rect, dot)) return false;
      if (k !== skip && overlap(spaced, grow(spots[k].rect, SPACE / 2))) return false;
    }
    return true;
  };

  for (let round = 0; round < order.length; round++) {
    let changed = false;
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        if (!crosses(a.from, a.to, b.from, b.to)) continue;
        const next = [...placed];
        next[i] = moveTo(order[i], b.rect);
        next[j] = moveTo(order[j], a.rect);
        if (overlap(grow(next[i].rect, SPACE / 2), grow(next[j].rect, SPACE / 2))) continue;
        if (!clear(i, next, -1) || !clear(j, next, -1)) continue;
        if (tangles(next) >= tangles(placed)) continue;
        placed[i] = next[i];
        placed[j] = next[j];
        changed = true;
      }
    }
    if (!changed) break;
  }
}

/** 선 위에 놓는 작은 꼬리표 하나 (점퍼선의 신호: 5 V, GND, HIGH, LOW) */
export interface TagItem {
  width: number;
  height: number;
  /** 놓을 수 있는 자리: 꼬리표의 가운데(px). 선을 따라 찍은 점들이고, 앞의 것이 먼저예요. */
  spots: readonly Point[];
  /** 지금 놓인 자리(spots의 차례). 그 자리가 아직 비어 있으면 옮기지 않아요 (꼬리표가 이리저리 뛰지 않게). */
  current?: number | null;
  /** 꼬리표가 덮으면 안 되는 선들(화면에서 꺾은선): 열린 카드에서 이어진 점선. 이 선이 지나는 자리는 막힌 자리와 같아요. */
  avoid?: readonly (readonly Point[])[];
  /**
   * 덮지 않을 선들: 다른 점퍼선. 다른 선 위에 얹힌 꼬리표는 다른 선의 것으로 읽혀서, 덮지 않는 자리가 없으면 감춰요.
   * 카드의 점선(avoid)과 달리 선의 굵기를 따라 간격(TagArea.wireGap)이 커져요.
   */
  near?: readonly (readonly Point[])[];
}

export interface TagArea {
  width: number;
  height: number;
  /** 화면 가장자리와 꼬리표 사이 */
  margin: number;
  /** 꼬리표가 덮지 않을 자리: 카드와 점, 조작 카드, 도구 막대, 핀 표시, 배선 안내 */
  blocked: readonly Rect[];
  /**
   * 꼬리표가 다른 점퍼선(near)의 가운데 줄에서 떨어질 거리(px). 화면에서 본 선의 굵기 절반에 조금 더한 값이라
   * 확대하면 커져요. 없으면 WIRE_GAP이에요.
   */
  wireGap?: number;
}

/**
 * 선 위의 한 자리에서 꼬리표의 가운데를 놓아 볼 곳 셋이에요: 선 위, 화면에서 본 선의 한쪽 옆, 다른 쪽 옆.
 * at은 선 위의 점, before와 after는 선을 따라 그 앞뒤의 점이에요(화면 좌표). 옆에 놓으면 꼬리표의 가장자리가 선에서 gap만큼 떨어져요.
 * 선이 화면에서 점으로 보이면(앞뒤가 같은 자리) 셋 다 선 위예요.
 */
export function tagSpots(at: Point, before: Point, after: Point, size: { width: number; height: number }, gap: number): Point[] {
  const dx = after.x - before.x;
  const dy = after.y - before.y;
  const length = Math.hypot(dx, dy);
  // 선을 거의 끝에서 보면(화면에서 아주 짧으면) 옆이 어느 쪽인지 프레임마다 흔들려서, 선 위에만 놓아요.
  if (length < MIN_RUN) return [at, at, at];
  // 선에 수직인 방향으로, 꼬리표를 그 방향으로 잰 절반 길이와 gap만큼 비켜요.
  const nx = -dy / length;
  const ny = dx / length;
  const reach = (Math.abs(nx) * size.width) / 2 + (Math.abs(ny) * size.height) / 2 + gap;
  return [at, { x: at.x + nx * reach, y: at.y + ny * reach }, { x: at.x - nx * reach, y: at.y - ny * reach }];
}

/** 화면에서 선의 앞뒤 점이 이보다(px) 가까우면 옆을 정하지 않아요. */
const MIN_RUN = 3;
/** 꼬리표와 꼬리표 사이 (px) */
const TAG_GAP = 4;
/** 시점이 움직이는 동안 지금 곳은 다른 선과 이만큼(px) 더 가까워져도 그대로 둬요. 경계에서 프레임마다 오가지 않게요. */
const STAY = 2;
/** 꼬리표와 카드의 점선(avoid) 사이 (px). 점선 끝이 꼬리표 바로 옆에 닿으면 꼬리표를 가리키는 것처럼 보여요. */
const LEADER_GAP = 10;
/** 꼬리표와 다른 점퍼선의 가운데 줄 사이 (px). TagArea.wireGap이 없을 때 써요. */
const WIRE_GAP = 6;

/** 꺾은선이 사각형을 지나는지 */
const crossesLine = (rect: Rect, line: readonly Point[]) =>
  line.length === 1 ? passes(line[0], line[0], rect) : line.some((p, i) => i > 0 && passes(line[i - 1], p, rect));

/**
 * 꼬리표마다 선 위의 자리를 골라요: spots의 차례(놓을 곳이 없으면 null). 받은 순서대로 놓아요.
 * 막힌 자리, 먼저 놓은 꼬리표, 피할 선(avoid)을 덮지 않고 3D 화면 안에 들어오는 첫 자리예요. 지금 자리가 그런 자리면 그대로 둬요.
 * 다른 점퍼선(near)도 덮지 않아요.
 */
export function placeTags(items: readonly TagItem[], area: TagArea): (number | null)[] {
  const placed: Rect[] = [];
  const rectAt = (item: TagItem, at: Point): Rect => ({
    x: at.x - item.width / 2,
    y: at.y - item.height / 2,
    width: item.width,
    height: item.height,
  });
  const clear = (rect: Rect, lines: readonly (readonly Point[])[] | undefined, gap: number) =>
    !lines?.some((line) => crossesLine(grow(rect, gap), line));
  const fits = (rect: Rect, item: TagItem) =>
    rect.x >= area.margin &&
    rect.y >= area.margin &&
    rect.x + rect.width <= area.width - area.margin &&
    rect.y + rect.height <= area.height - area.margin &&
    !area.blocked.some((block) => overlap(rect, block)) &&
    !placed.some((other) => overlap(grow(rect, TAG_GAP / 2), grow(other, TAG_GAP / 2))) &&
    clear(rect, item.avoid, LEADER_GAP) &&
    clear(rect, item.near, area.wireGap ?? WIRE_GAP);
  return items.map((item) => {
    const order = item.spots.map((_, i) => i);
    if (item.current != null && item.spots[item.current]) order.unshift(item.current);
    for (const i of order) {
      const rect = rectAt(item, item.spots[i]);
      if (!fits(rect, item)) continue;
      placed.push(rect);
      return i;
    }
    return null;
  });
}

/**
 * 시점이 움직이는 동안 꼬리표가 앉을 곳을 다시 골라요(카드 같은 막힌 자리는 시점이 멈춘 뒤 placeTags가 다시 봐요).
 * 다른 점퍼선(near)과 먼저 앉힌 꼬리표(taken)를 덮지 않는 곳으로 옮기는데, 지금 곳이 괜찮으면 그대로예요.
 * 먼저 같은 자리의 선 위와 양옆(spots에서 side개씩 묶인 것)을 보고, 거기도 안 되면(두 선이 화면에서 엇갈리는 곳)
 * 화면에서 가까운 곳부터 봐요. 괜찮은 곳이 없으면 null이에요(그동안 꼬리표를 감춰요. 다른 선 위에 얹히는 것보다 나아요).
 * 지금 곳은 STAY만큼 너그럽게 봐서, 다른 선이 경계를 오가도 꼬리표가 프레임마다 뛰지 않아요.
 */
export function shiftAside(item: TagItem, side: number, taken: readonly Rect[], wireGap = WIRE_GAP): number | null {
  const current = item.current;
  if (current == null || !item.spots[current]) return null;
  const clear = (i: number, gap = wireGap) => {
    const at = item.spots[i];
    const rect = { x: at.x - item.width / 2, y: at.y - item.height / 2, width: item.width, height: item.height };
    return (
      !taken.some((other) => overlap(grow(rect, TAG_GAP / 2), grow(other, TAG_GAP / 2))) &&
      !item.near?.some((line) => crossesLine(grow(rect, gap), line))
    );
  };
  // 대개는 지금 곳이 괜찮아요. 그때는 다른 곳을 늘어놓지 않아요.
  if (clear(current, Math.max(0, wireGap - STAY))) return current;
  const first = current - (current % side);
  const group = Array.from({ length: side }, (_, s) => first + s).filter((i) => i !== current && item.spots[i]);
  const from = item.spots[current];
  const rest = item.spots
    .map((at, i) => ({ i, far: Math.hypot(at.x - from.x, at.y - from.y) }))
    .filter(({ i }) => i !== current && !group.includes(i))
    .sort((a, b) => a.far - b.far)
    .map(({ i }) => i);
  return [...group, ...rest].find((i) => clear(i)) ?? null;
}
