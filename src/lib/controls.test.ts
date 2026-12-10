import { describe, expect, it } from 'vitest';
import type { Lesson, Param } from '../lessons/types';
import { followsChange, pairedPart, panelKeys, resetValues, routeParams } from './controls';

const cover: Param = { key: 'cover', label: '가린 정도', type: 'range', min: 0, max: 100, step: 1, value: 0, on: 'sensor' };
const color: Param = {
  key: 'color',
  label: 'LED 색',
  type: 'choice',
  value: 'red',
  view: 'breadboard',
  on: 'led',
  options: [
    { value: 'red', label: '빨강' },
    { value: 'blue', label: '파랑' },
  ],
};
const interval: Param = { key: 'intervalMs', label: '읽는 간격', type: 'range', min: 100, max: 1000, step: 100, value: 500 };
const threshold: Param = { key: 'threshold', label: '기준값', type: 'range', min: 0, max: 1023, step: 1, value: 500 };
const compare: Param = {
  key: 'compare',
  label: '비교',
  type: 'choice',
  value: 'lt',
  options: [
    { value: 'lt', label: '<', code: 'value < {{threshold}}' },
    { value: 'gt', label: '>', code: 'value > {{threshold}}' },
  ],
};

const lesson = (params: Param[], more: Partial<Lesson> = {}): Lesson =>
  ({ id: 't', title: '', summary: '', tips: [], params, view: 'direct', mount: () => ({}) as never, ...more }) as Lesson;
const values = (params: Param[]) => Object.fromEntries(params.map((param) => [param.key, param.value]));
const keys = (list: Param[]) => list.map((param) => param.key);

describe('값의 자리', () => {
  it('부품을 조작하는 값은 그 부품의 조작 카드로 가요', () => {
    const l = lesson([cover, interval], { code: 'delay({{intervalMs}});' });
    const placed = routeParams(l, values(l.params), undefined, ['board', 'sensor']);
    expect(keys(placed.byPart.sensor)).toEqual(['cover']);
    expect(keys(placed.sketch)).toEqual(['intervalMs']);
    expect(placed.measure).toEqual([]);
  });

  it('부품이 화면에 없으면 값을 잃지 않게 스케치 값에 남겨요', () => {
    const l = lesson([cover, interval]);
    const placed = routeParams(l, values(l.params), undefined, ['board']);
    expect(placed.byPart).toEqual({});
    expect(keys(placed.sketch)).toEqual(['cover', 'intervalMs']);
  });

  it('3D 화면을 띄우지 못했으면 부품의 값도 수업 패널에 놓아요', () => {
    const l = lesson([cover, interval]);
    const placed = routeParams(l, values(l.params), undefined, null);
    expect(placed.byPart).toEqual({});
    expect(keys(placed.sketch)).toEqual(['cover', 'intervalMs']);
  });

  it('지금 보기에 없는 값은 어디에도 놓지 않아요', () => {
    const l = lesson([color, interval]);
    expect(routeParams(l, values(l.params), 'module', ['board', 'led']).byPart).toEqual({});
    expect(keys(routeParams(l, values(l.params), 'breadboard', ['board', 'led']).byPart.led)).toEqual(['color']);
  });

  it('스케치에 들어가지 않는 측정 기준값은 측정 기록 안에 놓아요', () => {
    const measure = { threshold: { key: 'threshold' } } as Lesson['measure'];
    const l = lesson([threshold, interval], { code: 'delay({{intervalMs}});', measure });
    const placed = routeParams(l, values(l.params), undefined, ['board']);
    expect(keys(placed.measure)).toEqual(['threshold']);
    expect(keys(placed.sketch)).toEqual(['intervalMs']);
  });

  it('스케치에 들어가는 기준값은 스케치 값이에요 (코드 템플릿이나 선택지의 코드 조각)', () => {
    const measure = { threshold: { key: 'threshold' } } as Lesson['measure'];
    const inCode = lesson([threshold], { code: 'int t = {{threshold}};', measure });
    expect(keys(routeParams(inCode, values(inCode.params), undefined, ['board']).sketch)).toEqual(['threshold']);
    const inChoice = lesson([threshold, compare], { code: 'if ({{compare}}) {}', measure });
    const placed = routeParams(inChoice, values(inChoice.params), undefined, ['board']);
    expect(keys(placed.sketch)).toEqual(['threshold', 'compare']);
    expect(placed.measure).toEqual([]);
  });

  it('한 부품의 값은 수업에 적은 순서대로 놓여요', () => {
    const ambient: Param = { ...color, key: 'ambient', view: undefined, on: 'sensor' };
    const l = lesson([ambient, cover]);
    expect(keys(routeParams(l, values(l.params), undefined, ['sensor']).byPart.sensor)).toEqual(['ambient', 'cover']);
  });
});

describe('부품과 짝인 스케치 값', () => {
  const read: Param = { ...interval, pair: 'sensor' };
  const blink: Param = { ...interval, key: 'onMs', label: '켜져 있는 시간', pair: ['led', 'board-led'] };

  it('짝인 부품이 화면에 있으면 스케치 값과 그 부품의 조작 카드에 함께 놓여요', () => {
    const l = lesson([read, threshold], { code: 'delay({{intervalMs}}); int t = {{threshold}};' });
    const placed = routeParams(l, values(l.params), undefined, ['board', 'sensor']);
    expect(keys(placed.sketch)).toEqual(['intervalMs', 'threshold']);
    expect(keys(placed.byPart.sensor)).toEqual(['intervalMs']);
    // 같은 값이에요. 조절기만 두 곳에 있어요.
    expect(placed.byPart.sensor[0]).toBe(placed.sketch[0]);
  });

  it('조작 카드에는 그 부품만 조작하는 값이 먼저, 짝인 스케치 값이 뒤에 놓여요', () => {
    const l = lesson([read, cover]);
    const placed = routeParams(l, values(l.params), undefined, ['sensor']);
    expect(keys(placed.byPart.sensor)).toEqual(['cover', 'intervalMs']);
    expect(keys(placed.sketch)).toEqual(['intervalMs']);
  });

  it('짝인 부품이 화면에 없으면 스케치 값에만 있어요', () => {
    const l = lesson([read]);
    const placed = routeParams(l, values(l.params), undefined, ['board', 'lamp']);
    expect(placed.byPart).toEqual({});
    expect(keys(placed.sketch)).toEqual(['intervalMs']);
  });

  it('여럿을 적으면 화면에 있는 첫 부품에만 놓여요 (보기에 따라 부품이 달라지는 수업)', () => {
    const l = lesson([blink]);
    expect(Object.keys(routeParams(l, values(l.params), 'module', ['board', 'board-led']).byPart)).toEqual(['board-led']);
    expect(Object.keys(routeParams(l, values(l.params), 'breadboard', ['board', 'breadboard', 'led']).byPart)).toEqual(['led']);
    expect(Object.keys(routeParams(l, values(l.params), undefined, ['board', 'led', 'board-led']).byPart)).toEqual(['led']);
    expect(pairedPart(blink, ['board-led'])).toBe('board-led');
    expect(pairedPart(blink, ['board'])).toBeUndefined();
    expect(pairedPart(interval, ['sensor'])).toBeUndefined();
  });

  it('3D 화면을 띄우지 못했으면 스케치 값에 한 번만 나와요', () => {
    const l = lesson([read, cover]);
    const placed = routeParams(l, values(l.params), undefined, null);
    expect(placed.byPart).toEqual({});
    expect(keys(placed.sketch)).toEqual(['intervalMs', 'cover']);
    expect(pairedPart(read, null)).toBeUndefined();
  });

  it('지금 보이지 않는 값은 조작 카드에도 놓지 않아요', () => {
    const hidden: Param = { ...threshold, pair: 'led', showIf: { key: 'mode', value: 'threshold' } };
    const l = lesson([hidden]);
    expect(routeParams(l, { threshold: 500, mode: 'pwm' }, undefined, ['led']).byPart).toEqual({});
    expect(keys(routeParams(l, { threshold: 500, mode: 'threshold' }, undefined, ['led']).byPart.led)).toEqual(['threshold']);
  });
});

describe('기본값으로 되돌리는 범위', () => {
  const read: Param = { ...interval, pair: 'sensor' };
  const hidden: Param = { ...threshold, key: 'restMs', showIf: { key: 'rest', value: 'on' } };

  it('수업 패널의 기본값은 조작 카드에만 있는 값을 빼고 모두 되돌려요', () => {
    const measure = { threshold: { key: 'threshold' } } as Lesson['measure'];
    const l = lesson([cover, read, threshold, hidden], { code: 'delay({{intervalMs}});', measure });
    const placed = routeParams(l, { ...values(l.params), rest: 'none' }, undefined, ['sensor']);
    // 가림판은 센서의 카드에만 있어요. 짝인 읽는 간격, 측정 기록의 기준값, 지금 숨은 값은 패널에서 되돌려요.
    expect(panelKeys(l, placed)).toEqual(['intervalMs', 'threshold', 'restMs']);
  });

  it('3D 화면이 없으면 모든 값이 패널에 있으니 모두 되돌려요', () => {
    const l = lesson([cover, read]);
    expect(panelKeys(l, routeParams(l, values(l.params), undefined, null))).toEqual(['cover', 'intervalMs']);
  });

  it('적어 준 값만 기본값이 되고, 나머지는 그대로예요', () => {
    const l = lesson([cover, read, threshold]);
    const next = resetValues(l, { cover: 40, intervalMs: 900, threshold: 100 }, ['cover', 'intervalMs']);
    expect(next).toEqual({ cover: 0, intervalMs: 500, threshold: 100 });
  });

  it('되돌릴 때도 맞물린 값을 고쳐요', () => {
    const low: Param = { ...threshold, key: 'low', value: 10 };
    const high: Param = { ...threshold, key: 'high', value: 20 };
    const l = lesson([low, high], {
      constrain(v, changed) {
        if (Number(v.low) < Number(v.high)) return;
        if (changed === 'high') v.low = Number(v.high) - 1;
        else v.high = Number(v.low) + 1;
      },
    });
    // high만 되돌리면 low(50)와 어긋나서 low가 따라와요.
    expect(resetValues(l, { low: 50, high: 60 }, ['high'])).toEqual({ low: 19, high: 20 });
    expect(resetValues(l, { low: 50, high: 60 }, ['low', 'high'])).toEqual({ low: 10, high: 20 });
  });

  it('함께 되돌리는 값은 서로의 옛 값에 밀리지 않아요', () => {
    // 시간 띠: 지금 시각은 켠 시각보다 앞설 수 없어요. 어느 값을 바꾸든 지금 시각이 따라와요.
    const at: Param = { ...threshold, key: 'changedAt', value: 5000, max: 10000 };
    const now: Param = { ...threshold, key: 'now', value: 6500, max: 10000 };
    const l = lesson([at, now], {
      constrain(v) {
        if (Number(v.now) < Number(v.changedAt)) v.now = v.changedAt;
      },
    });
    // 지금 시각을 먼저 되돌려도 옛 켠 시각(8000)에 맞춰 도로 올라가지 않아요.
    expect(resetValues(l, { changedAt: 8000, now: 9000 }, ['now', 'changedAt'])).toEqual({ changedAt: 5000, now: 6500 });
    expect(resetValues(l, { changedAt: 8000, now: 9000 }, ['changedAt', 'now'])).toEqual({ changedAt: 5000, now: 6500 });
    // 지금 시각만 되돌리면 켠 시각은 그대로여야 해서, 지금 시각이 켠 시각에 맞춰져요.
    expect(resetValues(l, { changedAt: 8000, now: 9000 }, ['now'])).toEqual({ changedAt: 8000, now: 8000 });
  });

  it('넘겨준 값은 건드리지 않아요', () => {
    const l = lesson([cover]);
    const before = { cover: 40 };
    resetValues(l, before, ['cover']);
    expect(before).toEqual({ cover: 40 });
  });
});

describe('값을 바꿨을 때 코드 줄로 스크롤할지', () => {
  it('수업 패널에서 바꾸면 늘 바뀐 줄이 보이는 곳까지 가요', () => {
    expect(followsChange('panel', true)).toBe(true);
    expect(followsChange('panel', false)).toBe(true);
  });

  it('조작 카드에서 바꾸면 수업 패널이 따로 스크롤될 때만 가요 (좁은 화면에서는 페이지가 끌려가지 않게)', () => {
    expect(followsChange('card', true)).toBe(true);
    expect(followsChange('card', false)).toBe(false);
  });
});
