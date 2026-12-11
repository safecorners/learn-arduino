import { describe, expect, it } from 'vitest';
import type { Lesson, Param } from '../lessons/types';
import { followsChange, pairedPart, panelKeys, resetValues, routeParams } from './controls';

const power: Param = { key: 'power', label: 'USB 전원', type: 'toggle', value: false, on: 'board' };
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
const onMs: Param = { key: 'onMs', label: '켜져 있는 시간', type: 'range', min: 50, max: 2000, step: 50, value: 200 };
const offMs: Param = { key: 'offMs', label: '꺼져 있는 시간', type: 'range', min: 50, max: 2000, step: 50, value: 800 };

const lesson = (params: Param[], more: Partial<Lesson> = {}): Lesson =>
  ({ id: 't', title: '', summary: '', tips: [], params, view: 'direct', mount: () => ({}) as never, ...more }) as Lesson;
const keys = (list: Param[]) => list.map((param) => param.key);

describe('값의 자리', () => {
  it('부품을 조작하는 값은 그 부품의 조작 카드로 가요', () => {
    const l = lesson([power, onMs], { code: 'delay({{onMs}});' });
    const placed = routeParams(l, undefined, ['board', 'lamp']);
    expect(keys(placed.byPart.board)).toEqual(['power']);
    expect(keys(placed.sketch)).toEqual(['onMs']);
  });

  it('부품이 화면에 없으면 값을 잃지 않게 스케치 값에 남겨요', () => {
    const l = lesson([power, onMs]);
    const placed = routeParams(l, undefined, ['lamp']);
    expect(placed.byPart).toEqual({});
    expect(keys(placed.sketch)).toEqual(['power', 'onMs']);
  });

  it('3D 화면을 띄우지 못했으면 부품의 값도 수업 패널에 놓아요', () => {
    const l = lesson([power, onMs]);
    const placed = routeParams(l, undefined, null);
    expect(placed.byPart).toEqual({});
    expect(keys(placed.sketch)).toEqual(['power', 'onMs']);
  });

  it('지금 보기에 없는 값은 어디에도 놓지 않아요', () => {
    const l = lesson([color, onMs]);
    const module = routeParams(l, 'module', ['board', 'led']);
    expect(module.byPart).toEqual({});
    expect(keys(module.sketch)).toEqual(['onMs']);
    expect(keys(routeParams(l, 'breadboard', ['board', 'led']).byPart.led)).toEqual(['color']);
  });

  it('한 부품의 값은 수업에 적은 순서대로 놓여요', () => {
    const cut: Param = { ...color, key: 'cut', view: undefined, on: 'board' };
    const l = lesson([power, cut]);
    expect(keys(routeParams(l, undefined, ['board']).byPart.board)).toEqual(['power', 'cut']);
  });
});

describe('부품과 짝인 스케치 값', () => {
  const interval: Param = { ...onMs, key: 'interval', pair: 'board-led' };
  const blink: Param = { ...onMs, pair: ['led', 'board-led'] };

  it('짝인 부품이 화면에 있으면 스케치 값과 그 부품의 조작 카드에 함께 놓여요', () => {
    const l = lesson([interval, offMs], { code: 'delay({{interval}}); delay({{offMs}});' });
    const placed = routeParams(l, undefined, ['board', 'board-led']);
    expect(keys(placed.sketch)).toEqual(['interval', 'offMs']);
    expect(keys(placed.byPart['board-led'])).toEqual(['interval']);
    // 같은 값이에요. 조절기만 두 곳에 있어요.
    expect(placed.byPart['board-led'][0]).toBe(placed.sketch[0]);
  });

  it('조작 카드에는 그 부품만 조작하는 값이 먼저, 짝인 스케치 값이 뒤에 놓여요', () => {
    const l = lesson([blink, color]);
    const placed = routeParams(l, 'breadboard', ['led']);
    expect(keys(placed.byPart.led)).toEqual(['color', 'onMs']);
    expect(keys(placed.sketch)).toEqual(['onMs']);
  });

  it('짝인 부품이 화면에 없으면 스케치 값에만 있어요', () => {
    const l = lesson([interval]);
    const placed = routeParams(l, undefined, ['board', 'lamp']);
    expect(placed.byPart).toEqual({});
    expect(keys(placed.sketch)).toEqual(['interval']);
  });

  it('여럿을 적으면 화면에 있는 첫 부품에만 놓여요 (보기에 따라 부품이 달라지는 수업)', () => {
    const l = lesson([blink]);
    expect(Object.keys(routeParams(l, 'module', ['board', 'board-led']).byPart)).toEqual(['board-led']);
    expect(Object.keys(routeParams(l, 'breadboard', ['board', 'breadboard', 'led']).byPart)).toEqual(['led']);
    expect(Object.keys(routeParams(l, undefined, ['board', 'led', 'board-led']).byPart)).toEqual(['led']);
    expect(pairedPart(blink, ['board-led'])).toBe('board-led');
    expect(pairedPart(blink, ['board'])).toBeUndefined();
    expect(pairedPart(onMs, ['led'])).toBeUndefined();
  });

  it('3D 화면을 띄우지 못했으면 스케치 값에 한 번만 나와요', () => {
    const l = lesson([blink, power]);
    const placed = routeParams(l, undefined, null);
    expect(placed.byPart).toEqual({});
    expect(keys(placed.sketch)).toEqual(['onMs', 'power']);
    expect(pairedPart(blink, null)).toBeUndefined();
  });

  it('지금 보기에 없는 값은 조작 카드에도 놓지 않아요', () => {
    const hidden: Param = { ...blink, view: 'breadboard' };
    const l = lesson([hidden]);
    expect(routeParams(l, 'module', ['led']).byPart).toEqual({});
    expect(keys(routeParams(l, 'breadboard', ['led']).byPart.led)).toEqual(['onMs']);
  });
});

describe('기본값으로 되돌리는 범위', () => {
  const blink: Param = { ...onMs, pair: ['led', 'board-led'] };

  it('수업 패널의 기본값은 조작 카드에만 있는 값을 빼고 모두 되돌려요', () => {
    const l = lesson([power, blink, offMs, color], { code: 'delay({{onMs}}); delay({{offMs}});' });
    const placed = routeParams(l, 'module', ['board', 'board-led']);
    // USB 전원은 보드의 카드에만 있어요. 짝인 켜져 있는 시간, 지금 보기에 없는 LED 색은 패널에서 되돌려요.
    expect(panelKeys(l, placed)).toEqual(['onMs', 'offMs', 'color']);
  });

  it('3D 화면이 없으면 모든 값이 패널에 있으니 모두 되돌려요', () => {
    const l = lesson([power, blink]);
    expect(panelKeys(l, routeParams(l, undefined, null))).toEqual(['power', 'onMs']);
  });

  it('적어 준 값만 기본값이 되고, 나머지는 그대로예요', () => {
    const l = lesson([power, onMs, offMs]);
    const next = resetValues(l, { power: true, onMs: 900, offMs: 100 }, ['power', 'onMs']);
    expect(next).toEqual({ power: false, onMs: 200, offMs: 100 });
  });

  it('넘겨준 값은 건드리지 않아요', () => {
    const l = lesson([onMs]);
    const before = { onMs: 900 };
    resetValues(l, before, ['onMs']);
    expect(before).toEqual({ onMs: 900 });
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
