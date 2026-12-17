import { describe, expect, it } from 'vitest';
import { beforeDot, covered, dotUnder, enterHull, growHull, hullOf, layoutCallouts, nearestOnRect, shapeArea, showCallouts, untangle, type CalloutArea, type CalloutItem, type Point, type Rect } from './callouts';

const AREA: CalloutArea = { width: 900, height: 700, margin: 10, blocked: [] };
const CARD = { width: 200, height: 70 };

const item = (id: string, x: number, y: number, more: Partial<CalloutItem> = {}): CalloutItem => ({ id, x, y, ...CARD, ...more });
const rectOf = (items: readonly CalloutItem[], placed: { id: string; x: number; y: number }[], id: string): Rect => {
  const spot = placed.find((p) => p.id === id)!;
  const { width, height } = items.find((i) => i.id === id)!;
  return { x: spot.x, y: spot.y, width, height };
};
const overlaps = (a: Rect, b: Rect) =>
  Math.min(a.x + a.width, b.x + b.width) > Math.max(a.x, b.x) && Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y);

/** 보드 위에 흩어진 여덟 부분 (1일차 "보드 만나기"와 비슷한 모양) */
const BOARD: Rect = { x: 250, y: 220, width: 400, height: 260 };
const EIGHT: CalloutItem[] = [
  item('led', 470, 300),
  item('mcu', 520, 400),
  item('usb', 270, 290),
  item('jack', 270, 430),
  item('digital', 500, 235),
  item('analog', 580, 465),
  item('power', 460, 465),
  item('reset', 300, 240),
].map((it) => ({ ...it, body: { x: it.x - 20, y: it.y - 12, width: 40, height: 24 }, keepOff: BOARD }));

describe('이름표 자리 잡기', () => {
  it('받은 순서대로 하나씩 자리를 돌려줘요', () => {
    const placed = layoutCallouts(EIGHT, AREA);
    expect(placed.map((p) => p.id)).toEqual(EIGHT.map((i) => i.id));
  });

  it('같은 입력에는 늘 같은 자리가 나와요', () => {
    expect(layoutCallouts(EIGHT, AREA)).toEqual(layoutCallouts([...EIGHT], AREA));
  });

  it('이름표끼리 겹치지 않아요', () => {
    const placed = layoutCallouts(EIGHT, AREA);
    for (const a of EIGHT) {
      for (const b of EIGHT) {
        if (a.id < b.id) expect(overlaps(rectOf(EIGHT, placed, a.id), rectOf(EIGHT, placed, b.id)), `${a.id} × ${b.id}`).toBe(false);
      }
    }
  });

  it('화면 밖으로 나가지 않아요', () => {
    const placed = layoutCallouts(EIGHT, AREA);
    for (const it of EIGHT) {
      const r = rectOf(EIGHT, placed, it.id);
      expect(r.x).toBeGreaterThanOrEqual(AREA.margin);
      expect(r.y).toBeGreaterThanOrEqual(AREA.margin);
      expect(r.x + r.width).toBeLessThanOrEqual(AREA.width - AREA.margin);
      expect(r.y + r.height).toBeLessThanOrEqual(AREA.height - AREA.margin);
    }
  });

  it('다른 점과 자기 점을 덮지 않아요', () => {
    const placed = layoutCallouts(EIGHT, AREA);
    for (const card of EIGHT) {
      const r = rectOf(EIGHT, placed, card.id);
      for (const dot of EIGHT) {
        const inside = dot.x > r.x && dot.x < r.x + r.width && dot.y > r.y && dot.y < r.y + r.height;
        expect(inside, `${card.id}의 이름표가 ${dot.id}의 점을 덮음`).toBe(false);
      }
    }
  });

  it('비워 둘 자리(핀 표시, 도구 막대)에는 놓지 않아요', () => {
    const blocked: Rect[] = [
      { x: 700, y: 0, width: 200, height: 120 },
      { x: 250, y: 640, width: 400, height: 60 },
    ];
    const items = [item('a', 760, 150), item('b', 450, 610)];
    const placed = layoutCallouts(items, { ...AREA, blocked });
    for (const it of items) {
      for (const block of blocked) expect(overlaps(rectOf(items, placed, it.id), block)).toBe(false);
    }
  });

  it('자리가 넉넉하면 점 바로 위에 놓아요', () => {
    const [spot] = layoutCallouts([item('only', 450, 350)], AREA);
    expect(spot.x).toBe(450 - CARD.width / 2);
    expect(spot.y + CARD.height).toBeLessThan(350);
    expect(350 - (spot.y + CARD.height)).toBeLessThan(30);
  });

  it('가리키는 부품을 덮지 않고, 빈 종이가 없으면 큰 바탕 위에 올라가요', () => {
    const body: Rect = { x: 400, y: 250, width: 100, height: 120 };
    const backdrop: Rect = { x: 20, y: 20, width: 860, height: 660 };
    const items = [item('part', 450, 300, { body }), item('board', 200, 500, { body: backdrop, backdrop: true })];
    const placed = layoutCallouts(items, AREA);
    expect(overlaps(rectOf(items, placed, 'part'), body)).toBe(false);
    expect(overlaps(rectOf(items, placed, 'board'), backdrop)).toBe(true);
  });

  it('가까이에 빈 자리가 있으면 큰 바탕 바깥에 놓아요', () => {
    const backdrop: Rect = { x: 300, y: 200, width: 400, height: 300 };
    const items = [item('board', 330, 470, { body: backdrop, backdrop: true })];
    const placed = layoutCallouts(items, AREA);
    // 귀퉁이에 살짝 걸치는 것은 괜찮아요. 바탕을 덮은 넓이가 이름표의 15%를 넘지 않아요.
    const r = rectOf(items, placed, 'board');
    const w = Math.min(r.x + r.width, backdrop.x + backdrop.width) - Math.max(r.x, backdrop.x);
    const h = Math.min(r.y + r.height, backdrop.y + backdrop.height) - Math.max(r.y, backdrop.y);
    const covered = w > 0 && h > 0 ? w * h : 0;
    expect(covered / (r.width * r.height)).toBeLessThan(0.15);
  });

  it('점선이 다른 이름표 밑으로 지나가지 않아요', () => {
    const placed = layoutCallouts(EIGHT, AREA);
    for (const a of EIGHT) {
      const from = nearestOnRect(rectOf(EIGHT, placed, a.id), a.x, a.y);
      for (const b of EIGHT) {
        if (a.id === b.id) continue;
        const r = rectOf(EIGHT, placed, b.id);
        // 점선 위의 점을 촘촘히 찍어 다른 이름표 안에 들어가는지 봐요.
        for (let t = 0; t <= 1; t += 0.05) {
          const x = from.x + (a.x - from.x) * t;
          const y = from.y + (a.y - from.y) * t;
          const inside = x > r.x && x < r.x + r.width && y > r.y && y < r.y + r.height;
          expect(inside, `${a.id}의 점선이 ${b.id}의 이름표 밑으로 지나감`).toBe(false);
        }
      }
    }
  });

  it('보드 위의 부분은 되도록 보드 바깥에 이름표를 둬요', () => {
    const placed = layoutCallouts(EIGHT, AREA);
    const outside = EIGHT.filter((it) => !overlaps(rectOf(EIGHT, placed, it.id), { ...BOARD, x: BOARD.x + 40, y: BOARD.y + 40, width: BOARD.width - 80, height: BOARD.height - 80 }));
    expect(outside.length).toBeGreaterThanOrEqual(6);
  });

  it('비스듬한 판의 빈 모서리에는 이름표를 놓을 수 있어요', () => {
    // 마름모꼴 판: 둘러싼 네모(300~700, 200~500)의 네 귀퉁이는 빈 종이예요.
    const diamond: Point[] = [
      { x: 500, y: 200 },
      { x: 700, y: 350 },
      { x: 500, y: 500 },
      { x: 300, y: 350 },
    ];
    const items = [item('board', 330, 350, { body: diamond, backdrop: true })];
    const r = rectOf(items, layoutCallouts(items, AREA), 'board');
    expect(covered(r, diamond)).toBeLessThan(r.width * r.height * 0.05);
    // 점에서 멀리 달아나지 않아요 (네모로 봤다면 판의 네모 밖으로 나가야 했어요).
    expect(Math.hypot(nearestOnRect(r, 330, 350).x - 330, nearestOnRect(r, 330, 350).y - 350)).toBeLessThan(120);
  });

  it('점선이 다른 점을 스쳐 지나가지 않아요', () => {
    // 세로로 나란한 두 점: 아래 점의 이름표를 위로 올리면 점선이 위 점을 지나가요.
    const items = [item('upper', 450, 300), item('lower', 450, 380)];
    const placed = layoutCallouts(items, AREA);
    for (const [a, b] of [
      [items[0], items[1]],
      [items[1], items[0]],
    ]) {
      const from = nearestOnRect(rectOf(items, placed, a.id), a.x, a.y);
      for (let t = 0; t <= 1; t += 0.02) {
        const x = from.x + (a.x - from.x) * t;
        const y = from.y + (a.y - from.y) * t;
        expect(Math.hypot(x - b.x, y - b.y), `${a.id}의 점선이 ${b.id}의 점을 스침`).toBeGreaterThan(14);
      }
    }
  });

  it('다른 점 바로 옆에는 이름표를 두지 않아요 (그 점의 이름표처럼 보여요)', () => {
    const placed = layoutCallouts(EIGHT, AREA);
    for (const a of EIGHT) {
      const r = rectOf(EIGHT, placed, a.id);
      for (const b of EIGHT) {
        if (a.id === b.id) continue;
        const gap = Math.hypot(nearestOnRect(r, b.x, b.y).x - b.x, nearestOnRect(r, b.x, b.y).y - b.y);
        expect(gap, `${a.id}의 이름표가 ${b.id}의 점에 붙음`).toBeGreaterThan(10);
      }
    }
  });

  it('화면이 이름표보다 작아도 자리를 돌려줘요', () => {
    const placed = layoutCallouts([item('a', 50, 30)], { width: 120, height: 60, margin: 10, blocked: [] });
    expect(placed).toHaveLength(1);
    expect(Number.isFinite(placed[0].x) && Number.isFinite(placed[0].y)).toBe(true);
  });
});

describe('보여 줄 이름표 고르기', () => {
  const ids = (spots: readonly { id: string }[]) => spots.map((spot) => spot.id);
  /** 화면의 크기에 맞춰 보드를 가운데에 둔 여덟 부분. 리셋 버튼은 자리를 양보해요. */
  const scene = (width: number, height: number) => {
    const dx = (width - AREA.width) / 2;
    const dy = (height - AREA.height) / 2;
    const shift = (r: Rect): Rect => ({ ...r, x: r.x + dx, y: r.y + dy });
    const items = EIGHT.map((it): CalloutItem => ({ ...it, x: it.x + dx, y: it.y + dy, body: shift(it.body as Rect), keepOff: shift(BOARD), yields: it.id === 'reset' }));
    return { area: { ...AREA, width, height }, items, others: items.filter((it) => !it.yields) };
  };

  it('자리가 넉넉하면 양보하는 이름표까지 모두 보여요', () => {
    const { area, items } = scene(900, 700);
    expect(showCallouts(items, area)).toEqual(layoutCallouts(items, area));
  });

  /** 양보하는 이름표의 점(반지름 10px)을 덮은 이름표들 */
  const onDot = (items: readonly CalloutItem[], shown: ReturnType<typeof showCallouts>) => {
    const { x, y } = items.find((it) => it.yields)!;
    const dot: Rect = { x: x - 10, y: y - 10, width: 20, height: 20 };
    return ids(shown.filter((spot) => covered(rectOf(items, shown, spot.id), dot) > 0));
  };

  it('다른 이름표를 밀어내게 되면 양보하는 이름표만 빠져요. 보이는 이름표는 그것이 처음부터 없을 때와 같아요', () => {
    const { area, items, others } = scene(700, 560);
    // 이 화면에는 일곱 장은 들어가고, 여덟 장을 놓으면 다른 이름표가 감춰져요.
    expect(ids(showCallouts(others, area))).toEqual(ids(others));
    const stubborn = items.map((it) => ({ ...it, yields: false }));
    expect(ids(showCallouts(stubborn, area))).not.toEqual(expect.arrayContaining(ids(others)));

    expect(ids(showCallouts(items, area))).toEqual(ids(others));
  });

  it('다른 이름표의 점을 덮게 되어도 양보해요. 감춰지는 이름표가 없어도요', () => {
    const { area, items, others } = scene(620, 380);
    const dotsUnder = (shown: ReturnType<typeof showCallouts>) =>
      others.filter((dot) =>
        shown.some((spot) => spot.id !== dot.id && covered(rectOf(items, shown, spot.id), { x: dot.x - 10, y: dot.y - 10, width: 20, height: 20 }) > 0),
      ).map((dot) => dot.id);
    // 여덟 장을 모두 놓을 수는 있지만, 그러면 아날로그 입력의 점이 다른 이름표에 덮여요.
    const stubborn = items.map((it) => ({ ...it, yields: false }));
    expect(ids(showCallouts(stubborn, area))).toEqual(ids(items));
    expect(dotsUnder(showCallouts(stubborn, area))).toContain('analog');
    expect(dotsUnder(showCallouts(others, area))).not.toContain('analog');

    const shown = showCallouts(items, area);
    expect(ids(shown)).not.toContain('reset');
    expect(dotsUnder(shown)).not.toContain('analog');
  });

  it('양보해도 점은 남으니, 나머지는 그 점을 비켜서 놓아요', () => {
    const { area, items, others } = scene(820, 380);
    // 양보하는 이름표가 처음부터 없는 것처럼 놓으면 전원 핀의 이름표가 그 점을 덮어요.
    expect(onDot(items, showCallouts(others, area))).toEqual(['power']);

    const shown = showCallouts(items, area);
    expect(ids(shown)).toEqual(ids(showCallouts(others, area)));
    expect(onDot(items, shown)).toEqual([]);
  });

  it('점을 비키느라 다른 이름표가 감춰지게 되면 비키지 않아요. 보이던 이름표가 먼저예요', () => {
    const { area, items, others } = scene(640, 380);
    const { x, y } = items.find((it) => it.yields)!;
    const dodging = showCallouts(others, { ...area, blocked: [{ x: x - 10, y: y - 10, width: 20, height: 20 }] });
    expect(ids(dodging).length).toBeLessThan(ids(showCallouts(others, area)).length);

    expect(showCallouts(items, area)).toEqual(showCallouts(others, area));
  });

  it('보드 위에 절반 넘게 얹히는 이름표는 양보하지 않아도 감춰요. 빈자리가 없을 때 부품의 이름처럼 읽히지 않게요', () => {
    const { area, others } = scene(780, 400);
    expect(ids(layoutCallouts(others, area))).toContain('analog');
    expect(ids(showCallouts(others, area))).toEqual(ids(others).filter((id) => id !== 'analog'));
  });

  it('없어도 어차피 감춰지는 이름표 때문에는 양보하지 않아요', () => {
    const { area, items } = scene(780, 400);
    expect(ids(showCallouts(items, area))).toEqual(ids(items).filter((id) => id !== 'analog'));
  });
});

describe('점선이 시작하는 곳', () => {
  const rect: Rect = { x: 100, y: 100, width: 200, height: 60 };
  it('이름표 테두리에서 점에 가장 가까운 곳이에요', () => {
    expect(nearestOnRect(rect, 180, 300)).toEqual({ x: 180, y: 160 });
    expect(nearestOnRect(rect, 20, 120)).toEqual({ x: 100, y: 120 });
    expect(nearestOnRect(rect, 400, 20)).toEqual({ x: 300, y: 100 });
  });
});

describe('점을 그리지 않는 부품의 점선이 끝나는 곳', () => {
  it('점이 있었다면 그 테두리였을 곳(10px 앞)에서 멈춰요. 선이 부품을 덮지 않아요', () => {
    expect(beforeDot({ x: 100, y: 0 }, { x: 0, y: 0 })).toEqual({ x: 10, y: 0 });
    const end = beforeDot({ x: 30, y: 40 }, { x: 0, y: 0 });
    expect(end.x).toBeCloseTo(6);
    expect(end.y).toBeCloseTo(8);
  });

  it('점보다 가까운 곳에서 시작한 선은 길이가 없어요. 거꾸로 뻗지 않아요', () => {
    expect(beforeDot({ x: 4, y: 3 }, { x: 0, y: 0 })).toEqual({ x: 4, y: 3 });
    expect(beforeDot({ x: 7, y: 7 }, { x: 7, y: 7 })).toEqual({ x: 7, y: 7 });
  });
});

describe('모양의 넓이', () => {
  const rect: Rect = { x: 0, y: 0, width: 100, height: 100 };
  const diamond: Point[] = [
    { x: 50, y: 0 },
    { x: 100, y: 50 },
    { x: 50, y: 100 },
    { x: 0, y: 50 },
  ];

  it('네모와 다각형의 넓이를 구해요', () => {
    expect(shapeArea(rect)).toBe(10_000);
    expect(shapeArea(diamond)).toBe(5_000);
  });

  it('네모끼리 겹친 넓이', () => {
    expect(covered(rect, { x: 50, y: 50, width: 100, height: 100 })).toBe(2_500);
    expect(covered(rect, { x: 200, y: 0, width: 10, height: 10 })).toBe(0);
  });

  it('네모와 다각형이 겹친 넓이', () => {
    // 마름모가 네모 안에 다 들어 있어요.
    expect(covered(rect, diamond)).toBeCloseTo(5_000);
    // 왼쪽 절반만
    expect(covered({ x: 0, y: 0, width: 50, height: 100 }, diamond)).toBeCloseTo(2_500);
    // 마름모의 빈 귀퉁이에 놓인 네모는 겹치지 않아요.
    expect(covered({ x: 0, y: 0, width: 20, height: 20 }, diamond)).toBeCloseTo(0);
    // 꼭짓점이 도는 방향이 반대여도 같아요.
    expect(covered(rect, [...diamond].reverse())).toBeCloseTo(5_000);
  });

  it('점들을 둘러싸는 볼록한 다각형', () => {
    const hull = hullOf([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
      { x: 50, y: 50 },
      { x: 20, y: 70 },
    ]);
    expect(hull).toHaveLength(4);
    expect(shapeArea(hull)).toBe(10_000);
  });

  it('점이 둘뿐이면 그대로 돌려줘요', () => {
    expect(hullOf([{ x: 1, y: 2 }, { x: 3, y: 4 }])).toHaveLength(2);
  });
});

describe('untangle', () => {
  const area = { width: 800, height: 600, margin: 8, blocked: [] };
  const item = (id: string, x: number, y: number) => ({ id, x, y, width: 200, height: 60 });
  const spot = (it: ReturnType<typeof item>, x: number, y: number) => {
    const rect = { x, y, width: it.width, height: it.height };
    return { id: it.id, rect, from: nearestOnRect(rect, it.x, it.y), to: { x: it.x, y: it.y } };
  };

  it('점선이 엇갈린 두 이름표의 자리를 맞바꿔요', () => {
    // 왼쪽 점의 이름표가 오른쪽 아래에, 오른쪽 점의 이름표가 왼쪽 아래에 있어요.
    const left = item('left', 300, 200);
    const right = item('right', 500, 200);
    const placed = [spot(left, 480, 400), spot(right, 120, 400)];
    untangle([left, right], placed, area);
    expect(placed[0].rect.x).toBe(120);
    expect(placed[1].rect.x).toBe(480);
  });

  it('바꾼 자리가 막힌 자리를 덮으면 그대로 둬요', () => {
    const left = item('left', 300, 200);
    const right = item('right', 500, 200);
    const placed = [spot(left, 480, 400), spot(right, 120, 400)];
    untangle([left, right], placed, { ...area, blocked: [{ x: 100, y: 380, width: 40, height: 40 }] });
    expect(placed[0].rect.x).toBe(480);
  });
});

describe('누른 자리의 점 찾기', () => {
  const dots = [
    { id: 'board', x: 100, y: 100 },
    { id: 'led', x: 300, y: 200 },
  ];

  it('점의 원 안이면 그 점이에요 (가운데, 안쪽, 테두리)', () => {
    expect(dotUnder(dots, 300, 200)).toBe('led');
    expect(dotUnder(dots, 292, 209)).toBe('led');
    expect(dotUnder(dots, 314, 200)).toBe('led');
    expect(dotUnder(dots, 100, 86)).toBe('board');
  });

  it('원 밖이면 없어요. 네모의 귀퉁이도 원 밖이에요', () => {
    expect(dotUnder(dots, 315, 200)).toBeNull();
    expect(dotUnder(dots, 312, 212)).toBeNull();
    expect(dotUnder([], 0, 0)).toBeNull();
  });

  it('원이 겹치면 가까운 점이에요 (적은 순서와 상관없이)', () => {
    const near = [
      { id: 'a', x: 100, y: 100 },
      { id: 'b', x: 112, y: 100 },
    ];
    expect(dotUnder(near, 104, 100)).toBe('a');
    expect(dotUnder(near, 108, 100)).toBe('b');
    expect(dotUnder([...near].reverse(), 104, 100)).toBe('a');
  });
});

describe('작은 부품의 둘레 선', () => {
  const square: Point[] = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ];

  it('어느 쪽으로나 같은 만큼 넓혀요', () => {
    const grown = growHull(square, 4);
    const xs = grown.map((p) => p.x);
    const ys = grown.map((p) => p.y);
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map((v) => Math.round(v * 100) / 100)).toEqual([-4, 14, -4, 14]);
    // 귀퉁이는 둥글게 돌아가서, 대각선 쪽으로 더 나가지 않아요.
    expect(Math.max(...grown.map((p) => Math.hypot(p.x - 10, p.y - 10)).filter((_, i) => grown[i].x > 10 && grown[i].y > 10))).toBeCloseTo(4, 5);
  });

  it('밖에서 안으로 긋는 선은 둘레에 닿는 곳에서 끝나요', () => {
    expect(enterHull({ x: -20, y: 5 }, { x: 5, y: 5 }, square)).toEqual({ x: 0, y: 5 });
    const end = enterHull({ x: 5, y: 40 }, { x: 5, y: 5 }, square);
    expect([end.x, end.y]).toEqual([5, 10]);
  });

  it('둘레와 만나지 않으면(안에서 시작했거나 둘레가 없으면) 끝까지 그어요', () => {
    expect(enterHull({ x: 4, y: 4 }, { x: 5, y: 5 }, square)).toEqual({ x: 5, y: 5 });
    expect(enterHull({ x: -20, y: 5 }, { x: 5, y: 5 }, [])).toEqual({ x: 5, y: 5 });
  });
});
