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

type Polyline = readonly Point[];
type ConvexPolygon = readonly Point[];

export type Shape = Rect | ConvexPolygon;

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
  wireSpotsToAvoid?: readonly Rect[];
  partShapesToAvoid?: readonly Shape[];
}

export interface Placed {
  id: string;
  x: number;
  y: number;
}

const DOT_RADIUS_PX = 10;
const DOT_HIT_RADIUS_PX = 14;
const CALLOUT_GAP_PX = 8;
const NEIGHBOUR_CLEARANCE_PX = 28;
const CALLOUT_DISTANCES_PX = [18, 44, 76, 114, 160, 214, 276, 346, 424];
const LONG_LEADER_PX = 200;
const DIRECTIONS_PER_TURN = 24;
const REFINEMENT_ROUNDS = 2;
const MAX_KEEP_OFF_COVER_RATIO = 0.5;

const PENALTY = {
  overlap: 10_000,
  coversOtherDot: 2_400,
  leaderUnderCallout: 1_200,
  leaderGrazesOtherDot: 900,
  leaderAcrossPart: 600,
  leadersCross: 420,
  hugsOtherPart: 320,
  besideOtherDot: 240,
  coversWire: 90,
  touchesPart: 40,
  coversPartFully: 900,
  touchesBackdrop: 24,
  coversOtherBackdropFully: 560,
  coversOwnBackdropFully: 460,
  coversKeepOffFully: 360,
  belowDot: 9,
  longLeaderPerPx: 1.5,
};

const overlap = (a: Rect, b: Rect): number => {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};
const grow = (r: Rect, by: number): Rect => ({ x: r.x - by, y: r.y - by, width: r.width + by * 2, height: r.height + by * 2 });
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
const dotRect = ({ x, y }: Point): Rect => ({ x: x - DOT_RADIUS_PX, y: y - DOT_RADIUS_PX, width: DOT_RADIUS_PX * 2, height: DOT_RADIUS_PX * 2 });

function polygonArea(points: readonly Point[]): number {
  let twice = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    twice += a.x * b.y - b.x * a.y;
  }
  return Math.abs(twice) / 2;
}

function clip(points: readonly Point[], keep: (p: Point) => boolean, boundaryPoint: (a: Point, b: Point) => Point): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (keep(a)) out.push(a);
    if (keep(a) !== keep(b)) out.push(boundaryPoint(a, b));
  }
  return out;
}

const isRect = (shape: Shape): shape is Rect => !Array.isArray(shape);

export function shapeArea(shape: Shape): number {
  return Math.max(isRect(shape) ? shape.width * shape.height : polygonArea(shape), 1);
}

export function coveredArea(rect: Rect, shape: Shape): number {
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

export function growHull(hull: ConvexPolygon, by: number): Point[] {
  const cornerAngles = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);
  return hullOf(hull.flatMap((p) => cornerAngles.map((angle) => ({ x: p.x + Math.cos(angle) * by, y: p.y + Math.sin(angle) * by }))));
}

export function enterHull(from: Point, to: Point, hull: ConvexPolygon): Point {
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

function partCoverPenalty(rect: Rect, part: Shape, rectArea: number): number {
  const hidden = coveredArea(rect, part);
  return hidden > 1 ? PENALTY.touchesPart + (PENALTY.coversPartFully * hidden) / Math.min(rectArea, shapeArea(part)) : 0;
}

function backdropCoverPenalty(rect: Rect, backdrop: Shape, rectArea: number, fullCoverPenalty: number): number {
  const hidden = coveredArea(rect, backdrop);
  return hidden > 1 ? PENALTY.touchesBackdrop + (fullCoverPenalty * hidden) / rectArea : 0;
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

function ratioInside(a: Point, b: Point, shape: Shape): number {
  const samples = 10;
  let count = 0;
  for (let k = 0; k < samples; k++) {
    const t = (k + 0.5) / samples;
    if (inside({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, shape)) count++;
  }
  return count / samples;
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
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
    if (distance > DOT_HIT_RADIUS_PX || distance >= nearest) continue;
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
  if (length <= DOT_RADIUS_PX) return from;
  const part = DOT_RADIUS_PX / length;
  return { x: dot.x + (from.x - dot.x) * part, y: dot.y + (from.y - dot.y) * part };
}

function segmentsCross(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b) && side(a, b, c) !== 0 && side(c, d, a) !== 0;
}

function segmentCrossesRect(a: Point, b: Point, rect: Rect): boolean {
  const inside = (p: Point) => p.x > rect.x && p.x < rect.x + rect.width && p.y > rect.y && p.y < rect.y + rect.height;
  if (inside(a) || inside(b)) return true;
  const tl = { x: rect.x, y: rect.y };
  const tr = { x: rect.x + rect.width, y: rect.y };
  const bl = { x: rect.x, y: rect.y + rect.height };
  const br = { x: rect.x + rect.width, y: rect.y + rect.height };
  return segmentsCross(a, b, tl, tr) || segmentsCross(a, b, tr, br) || segmentsCross(a, b, br, bl) || segmentsCross(a, b, bl, tl);
}

export function layoutCallouts(items: readonly CalloutItem[], space: CalloutArea): Placed[] {
  const { width, height, margin } = space;
  const topToBottom = [...items].sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
  type Spot = { id: string; rect: Rect; from: Point; to: Point };

  const cheapestSpot = (item: CalloutItem, placed: readonly Spot[]): Spot => {
    const rectArea = item.width * item.height || 1;
    const fit = (x: number, y: number): Rect => ({
      x: clamp(x, margin, width - margin - item.width),
      y: clamp(y, margin, height - margin - item.height),
      width: item.width,
      height: item.height,
    });

    let best: { rect: Rect; cost: number; from: Point } | null = null;
    for (const distance of CALLOUT_DISTANCES_PX) {
      for (let direction = 0; direction < DIRECTIONS_PER_TURN; direction++) {
        const angle = (direction / DIRECTIONS_PER_TURN) * Math.PI * 2 - Math.PI / 2;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        const rect = fit(
          item.x + dx * distance - (dx < -0.01 ? item.width : dx > 0.01 ? 0 : item.width / 2),
          item.y + dy * distance - (dy < -0.01 ? item.height : dy > 0.01 ? 0 : item.height / 2),
        );
        const from = nearestOnRect(rect, item.x, item.y);
        const leaderLength = Math.hypot(from.x - item.x, from.y - item.y);
        const coversOwnDot = leaderLength < DOT_RADIUS_PX;
        if (coversOwnDot) continue;

        let cost = leaderLength;
        if (leaderLength > LONG_LEADER_PX) cost += (leaderLength - LONG_LEADER_PX) * PENALTY.longLeaderPerPx;
        cost += (dy + 1) * PENALTY.belowDot;
        const spaced = grow(rect, CALLOUT_GAP_PX / 2);
        for (const other of placed) {
          if (overlap(spaced, grow(other.rect, CALLOUT_GAP_PX / 2))) cost += PENALTY.overlap;
          if (segmentsCross(from, item, other.from, other.to)) cost += PENALTY.leadersCross;
          if (segmentCrossesRect(from, item, other.rect) || segmentCrossesRect(other.from, other.to, rect)) cost += PENALTY.leaderUnderCallout;
        }
        for (const block of space.blocked) if (overlap(spaced, block)) cost += PENALTY.overlap;
        for (const spot of space.wireSpotsToAvoid ?? []) if (overlap(rect, spot)) cost += PENALTY.coversWire;
        for (const part of space.partShapesToAvoid ?? []) {
          cost += partCoverPenalty(rect, part, rectArea);
          const crossedRatio = ratioInside(from, item, part);
          if (crossedRatio > 0 && !inside(item, part)) cost += crossedRatio * PENALTY.leaderAcrossPart;
        }
        const near = grow(rect, DOT_RADIUS_PX + 8);
        for (const other of items) {
          if (other.id === item.id) continue;
          const dot = dotRect(other);
          if (overlap(rect, dot)) cost += PENALTY.coversOtherDot;
          else if (overlap(near, dot)) cost += PENALTY.besideOtherDot;
          if (distanceToSegment(other, from, item) < DOT_RADIUS_PX + 6) cost += PENALTY.leaderGrazesOtherDot;
          if (other.body) {
            cost += other.backdrop
              ? backdropCoverPenalty(rect, other.body, rectArea, PENALTY.coversOtherBackdropFully)
              : partCoverPenalty(rect, other.body, rectArea);
          }
          if (other.body && !other.backdrop && coveredArea(grow(rect, NEIGHBOUR_CLEARANCE_PX), other.body) > 1) cost += PENALTY.hugsOtherPart;
          if (other.body && !other.backdrop && !inside(item, other.body)) cost += ratioInside(from, item, other.body) * PENALTY.leaderAcrossPart;
        }
        if (item.body) {
          cost += item.backdrop
            ? backdropCoverPenalty(rect, item.body, rectArea, PENALTY.coversOwnBackdropFully)
            : partCoverPenalty(rect, item.body, rectArea);
        }
        if (item.keepOff) cost += backdropCoverPenalty(rect, item.keepOff, rectArea, PENALTY.coversKeepOffFully);
        if (!best || cost < best.cost) best = { rect, cost, from };
      }
    }
    const aboveDot = {
      rect: fit(item.x - item.width / 2, item.y - DOT_RADIUS_PX - item.height),
      from: { x: item.x, y: item.y },
    };
    const { rect, from } = best ?? aboveDot;
    return { id: item.id, rect, from, to: { x: item.x, y: item.y } };
  };

  const placed: Spot[] = [];
  for (const item of topToBottom) placed.push(cheapestSpot(item, placed));
  for (let round = 0; round < REFINEMENT_ROUNDS; round++) {
    topToBottom.forEach((item, i) => {
      placed[i] = cheapestSpot(
        item,
        placed.filter((_, j) => j !== i),
      );
    });
  }
  untangle(topToBottom, placed, space);
  return items.map((item) => {
    const { rect } = placed.find((p) => p.id === item.id)!;
    return { id: item.id, x: rect.x, y: rect.y };
  });
}

export function showCallouts(items: readonly CalloutItem[], space: CalloutArea): Placed[] {
  const layoutVisible = (list: readonly CalloutItem[], area = space) =>
    layoutCallouts(list, area).filter((spot, i) => {
      const { width, height, keepOff } = list[i];
      return !keepOff || coveredArea({ x: spot.x, y: spot.y, width, height }, keepOff) <= width * height * MAX_KEEP_OFF_COVER_RATIO;
    });
  const withYielding = layoutVisible(items);
  const yielding = items.filter((item) => item.yields);
  if (!yielding.length) return withYielding;
  const others = items.filter((item) => !item.yields);
  const coveredDots = (spots: readonly Placed[]) =>
    others.filter((dot) =>
      spots.some((spot) => {
        if (spot.id === dot.id) return false;
        const { width, height } = items.find((item) => item.id === spot.id)!;
        return overlap({ x: spot.x, y: spot.y, width, height }, dotRect(dot)) > 0;
      }),
    );
  const withoutYielding = layoutVisible(others);
  const coveredAnyway = coveredDots(withoutYielding);
  const keepsOthersIntact = (spots: readonly Placed[]) =>
    withoutYielding.every(({ id }) => spots.some((spot) => spot.id === id)) &&
    coveredDots(spots).every((dot) => coveredAnyway.includes(dot));
  if (keepsOthersIntact(withYielding)) return withYielding;
  const dodging = layoutVisible(others, { ...space, blocked: [...space.blocked, ...yielding.map(dotRect)] });
  return keepsOthersIntact(dodging) ? dodging : withoutYielding;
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
      for (let j = i + 1; j < spots.length; j++) if (segmentsCross(spots[i].from, spots[i].to, spots[j].from, spots[j].to)) count++;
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
    if (Math.hypot(from.x - to.x, from.y - to.y) < DOT_RADIUS_PX) return false;
    const spaced = grow(rect, CALLOUT_GAP_PX / 2);
    if (space.blocked.some((block) => overlap(spaced, block))) return false;
    for (let k = 0; k < spots.length; k++) {
      if (k === index) continue;
      if (overlap(rect, dotRect(spots[k].to))) return false;
      if (k !== skip && overlap(spaced, grow(spots[k].rect, CALLOUT_GAP_PX / 2))) return false;
    }
    return true;
  };

  for (let round = 0; round < order.length; round++) {
    let changed = false;
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        if (!segmentsCross(a.from, a.to, b.from, b.to)) continue;
        const next = [...placed];
        next[i] = moveTo(order[i], b.rect);
        next[j] = moveTo(order[j], a.rect);
        if (overlap(grow(next[i].rect, CALLOUT_GAP_PX / 2), grow(next[j].rect, CALLOUT_GAP_PX / 2))) continue;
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

type SpotIndex = number;

export interface TagItem {
  width: number;
  height: number;
  spots: readonly Point[];
  current?: SpotIndex | null;
  avoid?: readonly Polyline[];
  otherWires?: readonly Polyline[];
}

export interface TagArea {
  width: number;
  height: number;
  margin: number;
  blocked: readonly Rect[];
  wireGap?: number;
}

export function tagSpots(
  onWire: Point,
  wireBefore: Point,
  wireAfter: Point,
  size: { width: number; height: number },
  gap: number,
): [onWire: Point, oneSide: Point, otherSide: Point] {
  const dx = wireAfter.x - wireBefore.x;
  const dy = wireAfter.y - wireBefore.y;
  const length = Math.hypot(dx, dy);
  if (length < END_ON_WIRE_PX) return [onWire, onWire, onWire];
  const normalX = -dy / length;
  const normalY = dx / length;
  const halfTagAcrossWire = (Math.abs(normalX) * size.width) / 2 + (Math.abs(normalY) * size.height) / 2;
  const offset = halfTagAcrossWire + gap;
  return [
    onWire,
    { x: onWire.x + normalX * offset, y: onWire.y + normalY * offset },
    { x: onWire.x - normalX * offset, y: onWire.y - normalY * offset },
  ];
}

const END_ON_WIRE_PX = 3;
const TAG_GAP_PX = 4;
const STAY_TOLERANCE_PX = 2;
const LEADER_GAP_PX = 10;
const DEFAULT_WIRE_GAP_PX = 6;

const polylineCrossesRect = (line: Polyline, rect: Rect) =>
  line.length === 1 ? segmentCrossesRect(line[0], line[0], rect) : line.some((p, i) => i > 0 && segmentCrossesRect(line[i - 1], p, rect));

export function placeTags(items: readonly TagItem[], area: TagArea): (SpotIndex | null)[] {
  const placed: Rect[] = [];
  const rectAt = (item: TagItem, at: Point): Rect => ({
    x: at.x - item.width / 2,
    y: at.y - item.height / 2,
    width: item.width,
    height: item.height,
  });
  const clear = (rect: Rect, lines: readonly Polyline[] | undefined, gap: number) =>
    !lines?.some((line) => polylineCrossesRect(line, grow(rect, gap)));
  const fits = (rect: Rect, item: TagItem) =>
    rect.x >= area.margin &&
    rect.y >= area.margin &&
    rect.x + rect.width <= area.width - area.margin &&
    rect.y + rect.height <= area.height - area.margin &&
    !area.blocked.some((block) => overlap(rect, block)) &&
    !placed.some((other) => overlap(grow(rect, TAG_GAP_PX / 2), grow(other, TAG_GAP_PX / 2))) &&
    clear(rect, item.avoid, LEADER_GAP_PX) &&
    clear(rect, item.otherWires, area.wireGap ?? DEFAULT_WIRE_GAP_PX);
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

export function shiftAside(item: TagItem, spotsPerPlace: number, taken: readonly Rect[], wireGap = DEFAULT_WIRE_GAP_PX): SpotIndex | null {
  const current = item.current;
  if (current == null || !item.spots[current]) return null;
  const clear = (i: number, gap = wireGap) => {
    const at = item.spots[i];
    const rect = { x: at.x - item.width / 2, y: at.y - item.height / 2, width: item.width, height: item.height };
    return (
      !taken.some((other) => overlap(grow(rect, TAG_GAP_PX / 2), grow(other, TAG_GAP_PX / 2))) &&
      !item.otherWires?.some((line) => polylineCrossesRect(line, grow(rect, gap)))
    );
  };
  if (clear(current, Math.max(0, wireGap - STAY_TOLERANCE_PX))) return current;
  const placeStart = current - (current % spotsPerPlace);
  const samePlace = Array.from({ length: spotsPerPlace }, (_, s) => placeStart + s).filter((i) => i !== current && item.spots[i]);
  const from = item.spots[current];
  const otherPlacesNearestFirst = item.spots
    .map((at, i) => ({ i, far: Math.hypot(at.x - from.x, at.y - from.y) }))
    .filter(({ i }) => i !== current && !samePlace.includes(i))
    .sort((a, b) => a.far - b.far)
    .map(({ i }) => i);
  return [...samePlace, ...otherPlacesNearestFirst].find((i) => clear(i)) ?? null;
}
