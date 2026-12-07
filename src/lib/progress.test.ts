import { describe, expect, it } from 'vitest';
import type { Lesson } from '@/lessons/types';
import { checkedCount, isComplete, progressOf, toggleCheck } from './progress';

const base = { title: '', summary: '', tips: [], params: [], mount: () => ({}) as never };
const sketch: Lesson = { ...base, id: 'sketch', code: 'void loop() {}', checks: [{ id: 's-1', label: '' }] };
const bare: Lesson = {
  ...base,
  id: 'bare',
  checks: [
    { id: 'b-1', label: '' },
    { id: 'b-2', label: '' },
  ],
};
const extra: Lesson = { ...base, id: 'extra', code: '', optional: true };

describe('완료 판정', () => {
  it('스케치가 있는 수업은 한 번 실행하면 끝이에요 (확인 체크와 상관없어요)', () => {
    expect(isComplete(sketch, [], { sketch: ['s-1'] })).toBe(false);
    expect(isComplete(sketch, ['sketch'], {})).toBe(true);
  });

  it('스케치가 없는 수업은 확인 항목을 모두 체크하면 끝이에요', () => {
    expect(isComplete(bare, ['bare'], {})).toBe(false);
    expect(isComplete(bare, [], { bare: ['b-1'] })).toBe(false);
    expect(isComplete(bare, [], { bare: ['b-2', 'b-1'] })).toBe(true);
  });

  it('스케치도 확인 항목도 없으면 끝낼 수 없어요', () => {
    expect(isComplete({ ...base, id: 'none' }, ['none'], {})).toBe(false);
  });

  it('수업에 없는 체크 id는 세지 않아요', () => {
    expect(checkedCount(bare, { bare: ['old', 'b-1'] })).toBe(1);
    expect(isComplete(bare, [], { bare: ['old', 'b-1'] })).toBe(false);
  });
});

describe('진도', () => {
  it('선택 활동을 뺀 수업으로 세요', () => {
    expect(progressOf([sketch, bare, extra], ['extra'], {})).toEqual({ done: 0, total: 2 });
    expect(progressOf([sketch, bare, extra], ['sketch', 'extra'], { bare: ['b-1', 'b-2'] })).toEqual({ done: 2, total: 2 });
  });
});

describe('확인 체크', () => {
  it('체크하고 다시 누르면 풀려요', () => {
    const once = toggleCheck({}, 'bare', 'b-1');
    expect(once).toEqual({ bare: ['b-1'] });
    expect(toggleCheck(once, 'bare', 'b-2')).toEqual({ bare: ['b-1', 'b-2'] });
    expect(toggleCheck(once, 'bare', 'b-1')).toEqual({ bare: [] });
  });

  it('다른 수업의 체크는 그대로 둬요', () => {
    const state = { other: ['x'] };
    expect(toggleCheck(state, 'bare', 'b-1')).toEqual({ other: ['x'], bare: ['b-1'] });
    expect(state).toEqual({ other: ['x'] });
  });
});
