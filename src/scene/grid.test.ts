import { describe, expect, it } from 'vitest';
import { COLS, PITCH, colX, holeExists, holeName, stripOf } from './grid';

describe('브레드보드 격자', () => {
  it('구멍은 2.54mm 간격이고 가운데를 기준으로 좌우가 대칭이에요', () => {
    expect(colX(2) - colX(1)).toBeCloseTo(PITCH);
    expect(colX(1)).toBeCloseTo(-colX(COLS));
  });

  it('있는 구멍과 없는 구멍을 가려요', () => {
    expect(holeExists({ col: 1, row: 'a' })).toBe(true);
    expect(holeExists({ col: 30, row: 'j' })).toBe(true);
    expect(holeExists({ col: 0, row: 'a' })).toBe(false);
    expect(holeExists({ col: 31, row: 'a' })).toBe(false);
    expect(holeExists({ col: 5, row: 'k' })).toBe(false);
    expect(holeExists({ col: 2.5, row: 'a' })).toBe(false);
  });

  it('전원 레일은 여섯 번째 칸마다 구멍이 비어 있어요', () => {
    expect(holeExists({ col: 5, row: 'top-' })).toBe(true);
    expect(holeExists({ col: 6, row: 'top-' })).toBe(false);
    expect(holeExists({ col: 12, row: 'bot+' })).toBe(false);
    // 가운데 줄에는 빈칸이 없어요.
    expect(holeExists({ col: 6, row: 'a' })).toBe(true);
  });

  it('세로 다섯 칸이 한 묶음이고, 홈을 사이에 둔 위아래는 다른 묶음이에요', () => {
    expect(stripOf({ col: 10, row: 'a' })).toBe(stripOf({ col: 10, row: 'e' }));
    expect(stripOf({ col: 10, row: 'e' })).not.toBe(stripOf({ col: 10, row: 'f' }));
    expect(stripOf({ col: 10, row: 'a' })).not.toBe(stripOf({ col: 11, row: 'a' }));
  });

  it('전원 레일은 한 줄이 통째로 한 묶음이에요', () => {
    expect(stripOf({ col: 1, row: 'top-' })).toBe(stripOf({ col: 29, row: 'top-' }));
    expect(stripOf({ col: 1, row: 'top-' })).not.toBe(stripOf({ col: 1, row: 'top+' }));
  });

  it('구멍 이름은 줄과 칸을 붙여 적어요', () => {
    expect(holeName({ col: 10, row: 'a' })).toBe('a10');
  });
});
