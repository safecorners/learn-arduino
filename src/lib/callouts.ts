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

export type Shape = Rect | readonly Point[];

export interface CalloutItem {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  body?: Shape;
  backdrop?: boolean;
  keepOff?: Shape;
  yields?: boolean;
}

export interface CalloutArea {
  width: number;
  height: number;
  margin: number;
  blocked: readonly Rect[];
  avoid?: readonly Rect[];
  shun?: readonly Shape[];
}

export interface Placed {
  id: string;
  x: number;
  y: number;
}

const DOT = 10;
const DOT_REACH = 14;
const SPACE = 8;
const HUG = 28;
const REACH = [18, 44, 76, 114, 160, 214, 276, 346, 424];
const FAR_LINE = 200;
const TURNS = 24;
const CROWDED = 0.5;

const overlap = (a: Rect, b: Rect): number => {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};
const grow = (r: Rect, by: number): Rect => ({ x: r.x - by, y: r.y - by, width: r.width + by * 2, height: r.height + by * 2 });
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

function polygonArea(points: readonly Point[]): number {
  let twice = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    twice += a.x * b.y - b.x * a.y;
  }
  return Math.abs(twice) / 2;
}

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

export function shapeArea(shape: Shape): number {
  return Math.max(isRect(shape) ? shape.width * shape.height : polygonArea(shape), 1);
}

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

export function growHull(hull: readonly Point[], by: number): Point[] {
  const turns = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);
  return hullOf(hull.flatMap((p) => turns.map((angle) => ({ x: p.x + Math.cos(angle) * by, y: p.y + Math.sin(angle) * by }))));
}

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

function cover(rect: Rect, body: Shape, size: number): number {
  const hidden = covered(rect, body);
  return hidden > 1 ? 40 + (900 * hidden) / Math.min(size, shapeArea(body)) : 0;
}

function rest(rect: Rect, ground: Shape, size: number, weight: number): number {
  const hidden = covered(rect, ground);
  return hidden > 1 ? 24 + (weight * hidden) / size : 0;
}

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

function through(a: Point, b: Point, shape: Shape): number {
  let count = 0;
  for (let k = 0; k < 10; k++) {
    const t = (k + 0.5) / 10;
    if (inside({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, shape)) count++;
  }
  return count / 10;
}

function away(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const span = dx * dx + dy * dy;
  const t = span ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / span)) : 0;
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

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

export function nearestOnRect(rect: Rect, x: number, y: number): Point {
  return { x: clamp(x, rect.x, rect.x + rect.width), y: clamp(y, rect.y, rect.y + rect.height) };
}

export function beforeDot(from: Point, dot: Point): Point {
  const length = Math.hypot(from.x - dot.x, from.y - dot.y);
  if (length <= DOT) return from;
  const part = DOT / length;
  return { x: dot.x + (from.x - dot.x) * part, y: dot.y + (from.y - dot.y) * part };
}

function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b) && side(a, b, c) !== 0 && side(c, d, a) !== 0;
}

function passes(a: Point, b: Point, rect: Rect): boolean {
  const inside = (p: Point) => p.x > rect.x && p.x < rect.x + rect.width && p.y > rect.y && p.y < rect.y + rect.height;
  if (inside(a) || inside(b)) return true;
  const tl = { x: rect.x, y: rect.y };
  const tr = { x: rect.x + rect.width, y: rect.y };
  const bl = { x: rect.x, y: rect.y + rect.height };
  const br = { x: rect.x + rect.width, y: rect.y + rect.height };
  return crosses(a, b, tl, tr) || crosses(a, b, tr, br) || crosses(a, b, br, bl) || crosses(a, b, bl, tl);
}

export function layoutCallouts(items: readonly CalloutItem[], space: CalloutArea): Placed[] {
  const { width, height, margin } = space;
  const order = [...items].sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
  type Spot = { id: string; rect: Rect; from: Point; to: Point };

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
        const angle = (turn / TURNS) * Math.PI * 2 - Math.PI / 2;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        const rect = fit(
          item.x + dx * reach - (dx < -0.01 ? item.width : dx > 0.01 ? 0 : item.width / 2),
          item.y + dy * reach - (dy < -0.01 ? item.height : dy > 0.01 ? 0 : item.height / 2),
        );
        const from = nearestOnRect(rect, item.x, item.y);
        const length = Math.hypot(from.x - item.x, from.y - item.y);
        if (length < DOT) continue;

        let cost = length;
        if (length > FAR_LINE) cost += (length - FAR_LINE) * 1.5;
        cost += (dy + 1) * 9;
        const spaced = grow(rect, SPACE / 2);
        for (const other of placed) {
          if (overlap(spaced, grow(other.rect, SPACE / 2))) cost += 10_000;
          if (crosses(from, item, other.from, other.to)) cost += 420;
          if (passes(from, item, other.rect) || passes(other.from, other.to, rect)) cost += 1_200;
        }
        for (const block of space.blocked) if (overlap(spaced, block)) cost += 10_000;
        for (const spot of space.avoid ?? []) if (overlap(rect, spot)) cost += 90;
        for (const part of space.shun ?? []) {
          cost += cover(rect, part, size);
          const crossing = through(from, item, part);
          if (crossing > 0 && !inside(item, part)) cost += crossing * 600;
        }
        const near = grow(rect, DOT + 8);
        for (const other of items) {
          if (other.id === item.id) continue;
          const dot = { x: other.x - DOT, y: other.y - DOT, width: DOT * 2, height: DOT * 2 };
          if (overlap(rect, dot)) cost += 2_400;
          else if (overlap(near, dot)) cost += 240;
          if (away(other, from, item) < DOT + 6) cost += 900;
          if (other.body) cost += other.backdrop ? rest(rect, other.body, size, 560) : cover(rect, other.body, size);
          if (other.body && !other.backdrop && covered(grow(rect, HUG), other.body) > 1) cost += 320;
          if (other.body && !other.backdrop && !inside(item, other.body)) cost += through(from, item, other.body) * 600;
        }
        if (item.body) cost += item.backdrop ? rest(rect, item.body, size, 460) : cover(rect, item.body, size);
        if (item.keepOff) cost += rest(rect, item.keepOff, size, 360);
        if (!best || cost < best.cost) best = { rect, cost, from };
      }
    }
    const { rect, from } = best ?? {
      rect: fit(item.x - item.width / 2, item.y - DOT - item.height),
      from: { x: item.x, y: item.y },
    };
    return { id: item.id, rect, from, to: { x: item.x, y: item.y } };
  };

  const placed: Spot[] = [];
  for (const item of order) placed.push(place(item, placed));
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

export interface TagItem {
  width: number;
  height: number;
  spots: readonly Point[];
  current?: number | null;
  avoid?: readonly (readonly Point[])[];
  near?: readonly (readonly Point[])[];
}

export interface TagArea {
  width: number;
  height: number;
  margin: number;
  blocked: readonly Rect[];
  wireGap?: number;
}

export function tagSpots(at: Point, before: Point, after: Point, size: { width: number; height: number }, gap: number): Point[] {
  const dx = after.x - before.x;
  const dy = after.y - before.y;
  const length = Math.hypot(dx, dy);
  if (length < MIN_RUN) return [at, at, at];
  const nx = -dy / length;
  const ny = dx / length;
  const reach = (Math.abs(nx) * size.width) / 2 + (Math.abs(ny) * size.height) / 2 + gap;
  return [at, { x: at.x + nx * reach, y: at.y + ny * reach }, { x: at.x - nx * reach, y: at.y - ny * reach }];
}

const MIN_RUN = 3;
const TAG_GAP = 4;
const STAY = 2;
const LEADER_GAP = 10;
const WIRE_GAP = 6;

const crossesLine = (rect: Rect, line: readonly Point[]) =>
  line.length === 1 ? passes(line[0], line[0], rect) : line.some((p, i) => i > 0 && passes(line[i - 1], p, rect));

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
