import { describe, expect, it } from 'vitest';
import { drawnParts } from '@/scene/board';
import { BOARD, BOARD_HINT, BOARD_PARTS, BOARD_SMALL, boardTip } from './board-parts';

describe('보드 위 부품의 말풍선 글', () => {
  const drawn = drawnParts();
  const carded = Object.values(BOARD_PARTS).flatMap((part) => [...part.onBoard]);
  const small = BOARD_SMALL.flatMap((part) => [...part.onBoard]);

  it('3D로 그리는 부품 48개가 모두 글을 가져요', () => {
    expect(drawn).toHaveLength(48);
    for (const name of drawn) expect(boardTip(name), name).not.toBeNull();
  });

  it('카드가 있는 부분 9개와 작은 부품 39개가 겹치지 않고 그려진 부품을 꼭 맞게 덮어요', () => {
    expect(carded).toHaveLength(9);
    expect(small).toHaveLength(39);
    expect(new Set([...carded, ...small]).size).toBe(48);
    expect([...carded, ...small].sort()).toEqual([...drawn].sort());
  });

  it('그리지 않는 부품과 모르는 이름은 글이 없어요', () => {
    expect(drawn).not.toContain('JP2');
    expect(boardTip('JP2')).toBeNull();
    expect(boardTip('없는 부품')).toBeNull();
  });

  it('카드가 있는 부분은 카드와 같은 글을 써요', () => {
    expect(boardTip('X2')).toEqual({ name: BOARD_PARTS.usb.name, about: BOARD_PARTS.usb.about });
    expect(boardTip('IOL')).toEqual(boardTip('IOH'));
    expect(boardTip('IOL')?.name).toBe('디지털 핀');
  });

  it('같은 종류의 작은 부품은 같은 글을 써요', () => {
    expect(boardTip('C1')).toEqual(boardTip('C11'));
    expect(boardTip('C1')?.name).toBe('세라믹 커패시터');
    expect(boardTip('TX')?.name).toBe('TX LED');
    expect(boardTip('RX')?.name).toBe('RX LED');
    expect(boardTip('TX')?.about).not.toBe(boardTip('RX')?.about);
  });

  it('종류는 21개이고 이름과 열쇠가 서로 겹치지 않아요', () => {
    expect(BOARD_SMALL).toHaveLength(21);
    expect(new Set(BOARD_SMALL.map((part) => part.kind)).size).toBe(21);
    expect(new Set(BOARD_SMALL.map((part) => part.name)).size).toBe(21);
    const cardNames = new Set<string>([BOARD.name, ...Object.values(BOARD_PARTS).map((part) => part.name)]);
    for (const part of BOARD_SMALL) expect(cardNames.has(part.name), part.name).toBe(false);
  });

  it('아주 작은 부품은 5종류 17개예요', () => {
    const tiny = BOARD_SMALL.filter((part) => part.tiny);
    expect(tiny.map((part) => part.name)).toEqual(['세라믹 커패시터', '저항', '배리스터', '페라이트 비드', '인덕터']);
    expect(tiny.flatMap((part) => [...part.onBoard])).toHaveLength(17);
  });

  it('한 줄 설명은 40자를 넘지 않고 해요체로 끝나요', () => {
    for (const { name, about } of BOARD_SMALL) {
      expect(about.length, name).toBeLessThanOrEqual(40);
      expect(about, name).toMatch(/요\.$/);
    }
    expect(BOARD_HINT.length).toBeLessThanOrEqual(40);
  });
});
