import { describe, expect, it } from 'vitest';
import type { Lesson, Param } from '../lessons/types';
import { routeParams } from './controls';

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
