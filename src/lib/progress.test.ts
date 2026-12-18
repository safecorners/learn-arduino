import { describe, expect, it } from 'vitest';
import { lessons } from '@/lessons';
import type { Lesson } from '@/lessons/types';
import { checkedCount, isComplete, progressOf, remaining, toggleCheck } from './progress';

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
const both: Lesson = {
  ...base,
  id: 'both',
  code: 'void loop() {}',
  finish: 'run-and-checks',
  checks: [
    { id: 'r-1', label: '' },
    { id: 'r-2', label: '' },
  ],
};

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

  it('수업에 없는 체크 id는 세지 않아요', () => {
    expect(checkedCount(bare, { bare: ['old', 'b-1'] })).toBe(1);
    expect(isComplete(bare, [], { bare: ['old', 'b-1'] })).toBe(false);
  });
});

describe("실행과 확인을 모두 해야 끝나는 수업 (finish: 'run-and-checks')", () => {
  it('실행만 하면 끝나지 않고, 확인이 남아요', () => {
    expect(isComplete(both, ['both'], {})).toBe(false);
    expect(remaining(both, ['both'], {})).toBe('checks');
    expect(remaining(both, ['both'], { both: ['r-1'] })).toBe('checks');
  });

  it('확인만 하면 끝나지 않고, 실행이 남아요', () => {
    const checked = { both: ['r-1', 'r-2'] };
    expect(isComplete(both, [], checked)).toBe(false);
    expect(remaining(both, [], checked)).toBe('run');
  });

  it('아무것도 하지 않았거나 확인을 일부만 하면 둘 다 남아요', () => {
    expect(remaining(both, [], {})).toBe('both');
    expect(remaining(both, [], { both: ['r-1'] })).toBe('both');
  });

  it('둘 다 하면 끝이고 남은 일이 없어요', () => {
    const checked = { both: ['r-2', 'r-1'] };
    expect(isComplete(both, ['both'], checked)).toBe(true);
    expect(remaining(both, ['both'], checked)).toBeNull();
  });

  it('끝낸 뒤 체크를 풀면 확인만 남고, 다시 체크하면 실행을 다시 하지 않아도 끝이에요', () => {
    const done = ['both'];
    const unticked = toggleCheck({ both: ['r-1', 'r-2'] }, 'both', 'r-1');
    expect(isComplete(both, done, unticked)).toBe(false);
    expect(remaining(both, done, unticked)).toBe('checks');
    expect(isComplete(both, done, toggleCheck(unticked, 'both', 'r-1'))).toBe(true);
  });

  it('finish를 적지 않은 수업은 실행이나 확인 하나만 남아요', () => {
    expect(remaining(sketch, [], {})).toBe('run');
    expect(remaining(sketch, ['sketch'], {})).toBeNull();
    expect(remaining(bare, [], { bare: ['b-1'] })).toBe('checks');
    expect(remaining(bare, [], { bare: ['b-1', 'b-2'] })).toBeNull();
  });
});

describe('3D 화면을 열지 못해 실행할 수 없는 브라우저', () => {
  const allChecked = Object.fromEntries(lessons.map((lesson) => [lesson.id, lesson.checks.map((check) => check.id)]));

  it.each(lessons.map((lesson) => [lesson.id, lesson] as const))('%s: 확인 항목을 모두 체크하면 끝이에요', (id, lesson) => {
    expect(remaining(lesson, [], {}, false)).toBe('checks');
    const [, ...rest] = allChecked[id];
    expect(remaining(lesson, [], { [id]: rest }, false)).toBe('checks');
    expect(remaining(lesson, [], allChecked, false)).toBeNull();
    expect(isComplete(lesson, [], allChecked, false)).toBe(true);
  });

  it('네 수업 모두 확인만으로 진도가 다 차요', () => {
    expect(progressOf(lessons, [], allChecked, false)).toEqual({ done: 4, total: 4 });
  });

  it('실행을 세지 않아서, 전에 실행해 본 수업도 확인이 남으면 끝이 아니에요', () => {
    expect(remaining(sketch, ['sketch'], {}, false)).toBe('checks');
    expect(remaining(both, ['both'], {}, false)).toBe('checks');
  });

  it('나중에 실행할 수 있게 되면, 실행해야 끝나는 수업은 실행이 남아요', () => {
    const left = lessons.map((lesson) => [lesson.id, remaining(lesson, [], allChecked, true)]);
    expect(Object.fromEntries(left)).toEqual({ board: 'run', circuit: null, meet: 'run', blink: 'run' });
  });
});

describe('진도', () => {
  it('수업 가운데 끝낸 수를 세요', () => {
    expect(progressOf([sketch, bare], [], {})).toEqual({ done: 0, total: 2 });
    expect(progressOf([sketch, bare], ['sketch'], { bare: ['b-1'] })).toEqual({ done: 1, total: 2 });
    expect(progressOf([sketch, bare], ['sketch'], { bare: ['b-1', 'b-2'] })).toEqual({ done: 2, total: 2 });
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
