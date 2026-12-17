import { describe, expect, it } from 'vitest';
import { drawnParts } from '@/scene/board';
import layoutJson from '@/scene/uno-layout.json';
import { BOARD, BOARD_HINT, BOARD_PARTS, BOARD_SMALL, boardTip } from './board-parts';
import type { PartInfo } from './types';

const layout = layoutJson as unknown as {
  pins: Record<string, [number, number]>;
  parts: { name: string; pads: { x: number }[] }[];
};

describe('보드 위 부품의 말풍선 글', () => {
  const drawn = drawnParts();
  const carded = Object.values(BOARD_PARTS).flatMap((part) => [...part.onBoard]);
  const small = BOARD_SMALL.flatMap((part) => [...part.onBoard]);

  it('3D로 그리는 부품 48개가 모두 글을 가져요', () => {
    expect(drawn).toHaveLength(48);
    for (const name of drawn) expect(boardTip(name), name).not.toBeNull();
  });

  it('카드가 있는 부분 9개와 작은 부품 39개가 겹치지 않고 그려진 부품을 꼭 맞게 덮어요', () => {
    expect(Object.keys(BOARD_PARTS)).toHaveLength(8);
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
  });

  it('디지털 핀은 점과 이름표가 하나이고, 설명은 핀 줄마다 따로예요: 0~7번 줄과 8~13번 줄', () => {
    const digital: PartInfo = BOARD_PARTS.digital;
    // 이름표에는 이름만 보여요 (제 설명이 없어요). 설명은 두 줄의 것 둘뿐이에요.
    expect(digital.name).toBe('디지털 핀');
    expect(digital.about).toBeUndefined();
    expect(digital.areas?.map((area) => area.name)).toEqual(['디지털 핀 0~7', '디지털 핀 8~13']);
    expect(digital.areas?.flatMap((area) => area.onBoard)).toEqual(digital.onBoard);
    const [low, high] = digital.areas!;
    expect(boardTip('IOL')).toEqual({ name: '디지털 핀 0~7', about: low.about });
    expect(boardTip('IOH')).toEqual({ name: '디지털 핀 8~13', about: high.about });
    expect(low.about).not.toBe(high.about);
    for (const area of digital.areas!) {
      expect(area.about.length, area.name).toBeLessThanOrEqual(40);
      expect(area.about, area.name).toMatch(/요\.$/);
    }
    // 줄에 꽂힌 핀이 이름과 맞는지 설계 파일의 핀 자리로 확인해요.
    const along = (layoutName: string) => {
      const pads = layout.parts.find((part) => part.name === layoutName)!.pads.map((pad) => pad.x);
      const [from, to] = [Math.min(...pads) - 0.1, Math.max(...pads) + 0.1];
      return Object.entries(layout.pins)
        .filter(([, [x, y]]) => Math.abs(y - 50.8) < 0.1 && x > from && x < to)
        .sort(([, a], [, b]) => b[0] - a[0])
        .map(([pin]) => pin);
    };
    expect(along('IOL')).toEqual(['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7']);
    expect(along('IOH')).toEqual(['D8', 'D9', 'D10', 'D11', 'D12', 'D13', 'GND.1', 'AREF', 'SDA', 'SCL']);
  });

  it('구역이 없는 부분은 모두 제 설명이 있어요', () => {
    for (const part of Object.values<PartInfo>(BOARD_PARTS)) {
      if (!part.areas) expect(part.about?.length, part.id).toBeGreaterThan(0);
    }
  });

  it('카드가 있는 부분과 그 구역의 이름과 id는 서로 겹치지 않아요', () => {
    const names = Object.values<PartInfo>(BOARD_PARTS).flatMap((part) => [part.name, ...(part.areas ?? []).map((area) => area.name)]);
    expect(names).toHaveLength(10);
    expect(new Set([...names, ...BOARD_SMALL.map((part) => part.name)]).size).toBe(names.length + BOARD_SMALL.length);
    const ids = Object.values(BOARD_PARTS).map((part) => part.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('점을 그리지 않는 부분은 L LED 하나예요. 점보다 작아서 켜진 것이 점에 가려요', () => {
    const bare = Object.values<PartInfo>(BOARD_PARTS).filter((part) => part.noDot);
    expect(bare.map((part) => part.id)).toEqual(['board-led']);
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
