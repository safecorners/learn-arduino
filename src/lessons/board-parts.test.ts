import { describe, expect, it } from 'vitest';
import { drawnParts } from '@/scene/board';
import layoutJson from '@/scene/uno-layout.json';
import { BOARD, BOARD_HINT, BOARD_PARTS, BOARD_SMALL, boardNote, boardTip } from './board-parts';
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

  it('점을 윗면 한가운데에서 옮긴 부분은 리셋 버튼 하나예요. 한가운데가 처음 시점에서 USB 포트에 가려요', () => {
    const moved = Object.values<PartInfo>(BOARD_PARTS).filter((part) => part.dotShift);
    expect(moved.map((part) => part.id)).toEqual(['board-reset']);
    // 옮겨도 버튼의 윗면(6.2mm 네모) 안이에요.
    const { x, z } = moved[0].dotShift!;
    expect(Math.abs(x)).toBeLessThan(3.1);
    expect(Math.abs(z)).toBeLessThan(3.1);
  });

  it('자리가 모자랄 때 카드를 양보하는 부분도 리셋 버튼 하나예요', () => {
    const yielding = Object.values<PartInfo>(BOARD_PARTS).filter((part) => part.yields);
    expect(yielding.map((part) => part.id)).toEqual(['board-reset']);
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

describe('작은 부품의 설명 카드', () => {
  const tiny = BOARD_SMALL.filter((part) => part.tiny);
  const rest = BOARD_SMALL.filter((part) => !part.tiny);

  it('16종류에는 긴 설명이 있고, 아주 작은 5종류에는 한 줄 설명만 있어요', () => {
    expect(rest).toHaveLength(16);
    for (const { name, about, detail } of rest) {
      expect(detail, name).toBeDefined();
      expect(detail, name).toMatch(/요\.$/);
      expect(detail, name).not.toContain(about);
      // 휴대폰에서도 카드가 화면의 절반을 넘지 않게 짧게 써요.
      expect(detail!.length, name).toBeLessThanOrEqual(110);
    }
    expect(tiny).toHaveLength(5);
    for (const { name, detail } of tiny) expect(detail, name).toBeUndefined();
  });

  it('목록의 개수를 더하면 설계 파일에서 그리는 작은 부품의 수예요', () => {
    const carded = Object.values(BOARD_PARTS).flatMap((part): string[] => [...part.onBoard]);
    const drawn = drawnParts().filter((name) => !carded.includes(name));
    const inLayout = (names: readonly string[]) => layout.parts.filter((part) => names.includes(part.name)).length;
    for (const { name, onBoard } of BOARD_SMALL) expect(inLayout(onBoard), name).toBe(onBoard.length);
    expect(BOARD_SMALL.reduce((sum, { onBoard }) => sum + onBoard.length, 0)).toBe(drawn.length);
    expect(BOARD_SMALL.find((part) => part.name === '세라믹 커패시터')?.onBoard).toHaveLength(11);
  });

  it('글에 상표가 없고, 개수는 숫자로 적어요', () => {
    const texts = [...Object.values<PartInfo>(BOARD_PARTS), ...BOARD_SMALL].map(({ name, about, detail }) => `${name} ${about ?? ''} ${detail ?? ''}`);
    for (const text of texts) {
      expect(text).not.toMatch(/arduino|아두이노|genuino/i);
      expect(text).not.toMatch(/(한|두|세|네|다섯|여섯|일곱|여덟) 개/);
    }
  });

  it('보드에 그리는 부품은 모두 카드에 적을 이름, 그림, 설명이 있어요. 한 줄 설명은 말풍선과 같아요', () => {
    for (const name of drawnParts()) {
      const note = boardNote(name);
      expect(note?.icon, name).toBeTruthy();
      expect({ name: note?.name, about: note?.about }, name).toEqual(boardTip(name));
    }
    expect(boardNote('U3')?.detail).toBe(BOARD_SMALL.find((part) => part.kind === 'usb-chip')?.detail);
    expect(boardNote('JP2')).toBeNull();
  });

  it('큰 부분의 설명은 그 부분의 카드와 같고, 핀 줄은 그 줄의 이름과 설명에 핀 전체의 긴 설명이 붙어요', () => {
    const { name, icon, about, detail } = BOARD_PARTS.usb;
    expect(boardNote('X2')).toEqual({ name, icon, about, detail });
    const { areas, icon: pins, detail: pwm } = BOARD_PARTS.digital;
    expect(boardNote('IOL')).toEqual({ name: areas[0].name, icon: pins, about: areas[0].about, detail: pwm });
  });
});
