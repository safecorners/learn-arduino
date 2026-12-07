import { describe, expect, it } from 'vitest';
import { addSample, judge, NO_RECORD, type MeasureRecord } from './measure';

const record = (rows: Record<string, number[]>): MeasureRecord =>
  Object.entries(rows).reduce<MeasureRecord>(
    (all, [row, values]) => values.reduce((now, value) => addSample(now, row, value), all),
    NO_RECORD,
  );

describe('측정 기록', () => {
  it('읽은 값을 그 상황의 줄에 더해요', () => {
    const one = addSample(NO_RECORD, 'room', 690);
    expect(one).toEqual({ room: { count: 1, min: 690, max: 690 } });
    const three = addSample(addSample(one, 'room', 685), 'room', 694);
    expect(three.room).toEqual({ count: 3, min: 685, max: 694 });
  });

  it('다른 상황의 기록은 건드리지 않아요', () => {
    const both = record({ room: [690, 688], covered: [194] });
    expect(both).toEqual({ room: { count: 2, min: 688, max: 690 }, covered: { count: 1, min: 194, max: 194 } });
  });

  it('원래 기록을 고치지 않아요', () => {
    const before = record({ room: [690] });
    addSample(before, 'room', 700);
    expect(before.room).toEqual({ count: 1, min: 690, max: 690 });
    expect(NO_RECORD).toEqual({});
  });
});

describe('기준값 판정', () => {
  const pair = ['covered', 'room'] as const;
  const measured = record({ room: [685, 690, 695], covered: [186, 196, 190] });

  it('덜 읽은 상황이 있으면 무엇을 더 읽어야 하는지 알려요', () => {
    expect(judge(NO_RECORD, pair, 500)).toEqual({ kind: 'need', rows: ['covered', 'room'] });
    expect(judge(record({ room: [685, 690, 695] }), pair, 500)).toEqual({ kind: 'need', rows: ['covered'] });
    expect(judge(record({ room: [685, 690, 695], covered: [190, 191] }), pair, 500)).toEqual({
      kind: 'need',
      rows: ['covered'],
    });
  });

  it('기준값이 두 범위 사이에 있어요', () => {
    expect(judge(measured, pair, 500)).toEqual({ kind: 'between', low: 196, high: 685 });
    expect(judge(measured, pair, 197)).toEqual({ kind: 'between', low: 196, high: 685 });
  });

  it('기준값이 범위 밖이면 고를 수 있는 값을 알려요', () => {
    expect(judge(measured, pair, 800)).toEqual({ kind: 'outside', low: 196, high: 685 });
    expect(judge(measured, pair, 100)).toEqual({ kind: 'outside', low: 196, high: 685 });
    // 범위의 끝 값과 같으면 사이가 아니에요.
    expect(judge(measured, pair, 196)).toEqual({ kind: 'outside', low: 196, high: 685 });
    expect(judge(measured, pair, 685)).toEqual({ kind: 'outside', low: 196, high: 685 });
  });

  it('어두울 때 값이 커지는 센서여도 똑같이 판정해요', () => {
    const reversed = record({ room: [200, 210, 205], covered: [800, 790, 810] });
    expect(judge(reversed, pair, 500)).toEqual({ kind: 'between', low: 210, high: 790 });
  });

  it('두 범위가 겹치면 사이가 없어요', () => {
    const mixed = record({ room: [400, 500, 600], covered: [550, 300, 350] });
    expect(judge(mixed, pair, 500)).toEqual({ kind: 'overlap' });
    const touching = record({ room: [500, 600, 550], covered: [300, 400, 500] });
    expect(judge(touching, pair, 500)).toEqual({ kind: 'overlap' });
  });
});
