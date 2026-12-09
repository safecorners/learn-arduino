import { describe, expect, it } from 'vitest';
import { bouncedBack, bounceTrain } from './bounce';
import { seeded } from './random';

describe('bounceTrain', () => {
  it('한 번 튈 때마다 두 번 뒤집히고, 모두 정해진 시간 안이에요', () => {
    const random = seeded(1);
    for (let bounces = 0; bounces <= 3; bounces++) {
      for (let n = 0; n < 50; n++) {
        const train = bounceTrain(8, bounces, random);
        expect(train).toHaveLength(bounces * 2);
        expect(train).toEqual([...train].sort((a, b) => a - b));
        expect(new Set(train).size).toBe(train.length);
        for (const at of train) {
          expect(Number.isInteger(at)).toBe(true);
          expect(at).toBeGreaterThanOrEqual(1);
          expect(at).toBeLessThanOrEqual(8);
        }
      }
    }
  });

  it('시간이 모자라면 들어가는 만큼만 튀고, 2ms보다 짧으면 튀지 않아요', () => {
    const random = seeded(2);
    expect(bounceTrain(0, 3, random)).toEqual([]);
    expect(bounceTrain(1, 3, random)).toEqual([]);
    expect(bounceTrain(2, 3, random)).toEqual([1, 2]);
    expect(bounceTrain(5, 3, random)).toHaveLength(4);
  });

  it('씨앗이 같으면 같은 순서로 튀어요', () => {
    const a = seeded(7);
    const b = seeded(7);
    for (let n = 0; n < 20; n++) expect(bounceTrain(12, 2, a)).toEqual(bounceTrain(12, 2, b));
  });
});

describe('bouncedBack', () => {
  it('뒤집힌 횟수가 홀수인 동안 옛 값이에요', () => {
    const train = [2, 3, 6, 7];
    expect([0, 1, 2, 2.5, 3, 5, 6, 6.9, 7, 100].map((t) => bouncedBack(train, t))).toEqual([
      false,
      false,
      true,
      true,
      false,
      false,
      true,
      true,
      false,
      false,
    ]);
  });

  it('튀지 않으면 늘 새 값이에요', () => {
    expect(bouncedBack([], 0)).toBe(false);
    expect(bouncedBack([], 50)).toBe(false);
  });
});
