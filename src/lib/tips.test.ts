import { describe, expect, it } from 'vitest';
import { BOARD, BOARD_HINT, BOARD_PARTS, BOARD_SMALL, BREADBOARD } from '../lessons/board-parts';
import type { PartInfo, WireInfo } from '../lessons/types';
import { noteOf, placeTip, pointables, tipOf, wireId, wireOf } from './tips';

/** 보드만 보는 수업: 카드가 있는 부분들 */
const tour: PartInfo[] = [BOARD_PARTS.usb, BOARD_PARTS.mcu, BOARD_PARTS.digital];
/** 회로 수업: 보드 전체가 카드 하나 */
const circuit: PartInfo[] = [BOARD, BREADBOARD, { id: 'led', name: 'LED와 저항', icon: 'led', about: '불을 켜요.' }];

describe('말풍선의 글', () => {
  it('수업의 부품은 그 카드의 이름과 한 줄 설명이에요', () => {
    expect(tipOf('led', circuit)).toEqual({ name: 'LED와 저항', about: '불을 켜요.', part: 'led' });
    expect(tipOf('breadboard', circuit)).toEqual({ name: BREADBOARD.name, about: BREADBOARD.about, part: 'breadboard' });
  });

  it('부품이 없는 기판은 어느 수업에서나 보드의 이름과 안내 글이에요', () => {
    expect(tipOf('board', tour)).toEqual({ name: 'UNO 보드', about: BOARD_HINT, part: 'board' });
    // 회로 수업에는 "UNO 보드" 카드가 있지만, 말풍선은 카드의 설명이 아니라 안내 글이에요.
    expect(tipOf('board', circuit)).toEqual({ name: 'UNO 보드', about: BOARD_HINT, part: 'board' });
    expect(tipOf('board', circuit)?.about).not.toBe(BOARD.about);
  });

  it('보드 위의 작은 부품은 종류의 글이고, 가리키는 카드가 없어요', () => {
    expect(tipOf('board:Y1', tour)).toEqual({ name: '수정 발진자', about: expect.any(String) });
    expect(tipOf('board:C3', circuit)?.name).toBe('세라믹 커패시터');
    expect(tipOf('board:C3', circuit)?.part).toBeUndefined();
  });

  it('이 수업에 카드가 있는 보드의 부분은 그 카드를 가리켜요', () => {
    expect(tipOf('board:X2', tour)).toEqual({ name: 'USB 포트', about: BOARD_PARTS.usb.about, part: 'board-usb' });
  });

  it('디지털 핀은 카드가 하나지만 말풍선은 핀 줄마다 따로예요', () => {
    const [low, high] = BOARD_PARTS.digital.areas;
    // 카드가 있는 수업: 줄의 이름과 설명이 뜨고, 가리키는 카드는 "디지털 핀" 하나예요.
    expect(tipOf('board:IOL', tour)).toEqual({ name: '디지털 핀 0~7', about: low.about, part: 'board-digital' });
    expect(tipOf('board:IOH', tour)).toEqual({ name: '디지털 핀 8~13', about: high.about, part: 'board-digital' });
    // 카드가 없는 수업: 같은 글이고, 가리키는 카드가 없어요.
    expect(tipOf('board:IOL', circuit)).toEqual({ name: '디지털 핀 0~7', about: low.about });
    expect(tipOf('board:IOH', circuit)).toEqual({ name: '디지털 핀 8~13', about: high.about });
    // "디지털 핀"에는 제 설명이 없어서, 그 부분 전체로는 말풍선이 없어요.
    expect(tipOf('board-digital', tour)).toBeNull();
  });

  it('수업이 그 부분의 글을 바꿔 쓰면 말풍선도 카드와 같은 글이에요', () => {
    const own: PartInfo[] = [{ ...BOARD_PARTS.usb, about: '이 수업에서는 전원만 받아요.' }];
    expect(tipOf('board:X2', own)?.about).toBe('이 수업에서는 전원만 받아요.');
  });

  it('이 수업에 카드가 없는 보드의 부분은 글만 있고 가리키는 카드가 없어요', () => {
    expect(tipOf('board:RESET', tour)).toEqual({ name: '리셋 버튼', about: BOARD_PARTS.reset.about });
    expect(tipOf('board:X2', circuit)).toEqual({ name: 'USB 포트', about: BOARD_PARTS.usb.about });
  });

  it('글이 없는 것은 null이에요', () => {
    expect(tipOf('board:JP2', tour)).toBeNull();
    expect(tipOf('없는 부품', circuit)).toBeNull();
    expect(tipOf('led', tour)).toBeNull();
  });
});

describe('점퍼선의 글', () => {
  const wires: WireInfo[] = [
    { pin: '5V', to: '신호등 R', color: '#d33', colorName: '빨강', note: '빨강 LED에 전기를 보내요.' },
    { pin: 'GND.2', to: '신호등 GND', color: '#222', colorName: '검정', note: '전기가 돌아와요.' },
    { pin: 'D9', to: '신호등 G', color: '#2a2', colorName: '초록', note: '초록 LED를 켜고 꺼요.' },
  ];

  it('말풍선은 색과 잇는 두 곳이에요. 보드의 핀은 배선 카드처럼 적어요', () => {
    expect(tipOf(wireId(0), circuit, wires)).toEqual({ name: '빨강 점퍼선', about: '5V → 신호등 R' });
    expect(tipOf(wireId(1), circuit, wires)).toEqual({ name: '검정 점퍼선', about: 'GND → 신호등 GND' });
    expect(tipOf(wireId(2), circuit, wires)).toEqual({ name: '초록 점퍼선', about: '9번 핀 → 신호등 G' });
  });

  it('설명 카드는 색의 이름과 그 선이 하는 일이에요', () => {
    expect(noteOf(wireId(0), circuit, wires)).toEqual({ id: 'wire:0', name: '빨강 점퍼선', icon: 'wire', about: '빨강 LED에 전기를 보내요.' });
  });

  it('id로 그 선을 찾아요. 선이 아니거나 이 배선에 없는 선이면 없어요', () => {
    expect(wireOf(wireId(2), wires)).toBe(wires[2]);
    for (const id of ['wire:3', 'board:Y1', 'led', null]) expect(wireOf(id, wires)).toBeUndefined();
    expect(tipOf('wire:3', circuit, wires)).toBeNull();
    expect(tipOf(wireId(0), circuit)).toBeNull();
    expect(noteOf('wire:3', circuit, wires)).toBeNull();
  });
});

describe('설명 카드의 글', () => {
  it('작은 부품은 종류의 이름, 그림, 설명이고, 보드 위의 그 부품 하나를 가리켜요', () => {
    const { name, icon, about, detail } = BOARD_SMALL.find((part) => part.kind === 'crystal')!;
    expect(noteOf('board:Y1', tour)).toEqual({ id: 'board:Y1', name, icon, about, detail, onBoard: ['Y1'] });
    // 같은 종류가 여럿이어도 누른 하나예요.
    expect(noteOf('board:C3', circuit)).toMatchObject({ id: 'board:C3', name: '세라믹 커패시터', onBoard: ['C3'] });
    expect(noteOf('board:C3', circuit)?.detail).toBeUndefined();
  });

  it('이 수업에 카드가 없는 보드의 부분도 같은 설명 카드예요', () => {
    expect(noteOf('board:RESET', tour)).toMatchObject({ name: '리셋 버튼', about: BOARD_PARTS.reset.about, onBoard: ['RESET'] });
    expect(noteOf('board:X2', circuit)).toMatchObject({ name: 'USB 포트', detail: BOARD_PARTS.usb.detail, onBoard: ['X2'] });
    expect(noteOf('board:IOL', circuit)).toMatchObject({ name: '디지털 핀 0~7', onBoard: ['IOL'] });
  });

  it('카드가 있는 부분, 기판, 수업의 부품, 모르는 것은 설명 카드가 없어요', () => {
    expect(noteOf('board:X2', tour)).toBeNull();
    expect(noteOf('board', circuit)).toBeNull();
    expect(noteOf('led', circuit)).toBeNull();
    expect(noteOf('board:JP2', tour)).toBeNull();
  });
});

describe('말풍선의 자리', () => {
  const size = { width: 200, height: 60 };
  const bounds = { width: 800, height: 600 };

  it('가운데에서는 마우스의 오른쪽 아래예요', () => {
    expect(placeTip({ x: 400, y: 300 }, size, bounds)).toEqual({ x: 414, y: 314 });
  });

  it('오른쪽 끝에서는 왼쪽으로, 아래 끝에서는 위로 뒤집어요', () => {
    expect(placeTip({ x: 700, y: 300 }, size, bounds)).toEqual({ x: 486, y: 314 });
    expect(placeTip({ x: 400, y: 560 }, size, bounds)).toEqual({ x: 414, y: 486 });
    expect(placeTip({ x: 790, y: 590 }, size, bounds)).toEqual({ x: 576, y: 516 });
  });

  it('왼쪽 위 구석에서는 그대로 오른쪽 아래예요', () => {
    expect(placeTip({ x: 2, y: 2 }, size, bounds)).toEqual({ x: 16, y: 16 });
  });

  it('네 구석과 가운데 어디에서도 3D 화면 안에 다 들어와요', () => {
    for (const x of [0, 5, 400, 795, 800]) {
      for (const y of [0, 5, 300, 595, 600]) {
        const at = placeTip({ x, y }, size, bounds);
        expect(at.x).toBeGreaterThanOrEqual(0);
        expect(at.y).toBeGreaterThanOrEqual(0);
        expect(at.x + size.width).toBeLessThanOrEqual(bounds.width);
        expect(at.y + size.height).toBeLessThanOrEqual(bounds.height);
      }
    }
  });

  it('말풍선이 마우스를 덮지 않아요 (뒤집을 자리가 있을 때)', () => {
    for (const x of [100, 400, 700]) {
      for (const y of [100, 300, 500]) {
        const at = placeTip({ x, y }, size, bounds);
        const covers = x >= at.x && x <= at.x + size.width && y >= at.y && y <= at.y + size.height;
        expect(covers).toBe(false);
      }
    }
  });

  it('화면이 말풍선보다 좁으면 왼쪽 위에 맞춰요', () => {
    expect(placeTip({ x: 50, y: 20 }, size, { width: 150, height: 40 })).toEqual({ x: 6, y: 6 });
  });
});

describe('가리킬 수 있는 것의 목록', () => {
  const bodies = [
    { name: 'Y1', object: 'crystal' },
    { name: 'X2', object: 'usb' },
  ];

  it('보드에 그린 부품이 맨 앞이에요. 이 수업에 카드가 없는 것은 누를 수도 있고, 그 id로 글이 찾아져요', () => {
    const list = pointables({ bodies, picks: [{ id: 'board', object: 'board' }], board: 'board', parts: circuit });
    expect(list.slice(0, 2)).toEqual([
      { id: 'board:Y1', object: 'crystal' },
      { id: 'board:X2', object: 'usb' },
    ]);
    expect(tipOf(list[0].id, circuit)?.name).toBe('수정 발진자');
    expect(noteOf(list[0].id, circuit)?.name).toBe('수정 발진자');
    expect(noteOf(list[1].id, circuit)?.name).toBe('USB 포트');
  });

  it('카드가 있는 부분의 몸체는 올릴 수만 있어요. 누르면 전처럼 그 부분의 카드예요', () => {
    const list = pointables({ bodies, picks: [{ id: 'board-usb', object: 'board', within: 'usb-box' }], board: 'board', parts: tour });
    expect(list.slice(0, 3)).toEqual([
      { id: 'board:Y1', object: 'crystal' },
      { id: 'board:X2', object: 'usb', select: false },
      { id: 'board-usb', object: 'board', within: 'usb-box' },
    ]);
    expect(tipOf(list[1].id, tour)?.part).toBe('board-usb');
  });

  it('수업의 부품은 그 뒤에, 상자가 있는 것(보드 위의 한 부분)부터 적은 순서대로 놓여요', () => {
    const picks = [
      { id: 'board', object: 'board' },
      { id: 'led', object: 'led' },
      { id: 'board-usb', object: 'board', within: 'usb-box' },
      { id: 'board-mcu', object: 'board', within: 'mcu-box' },
    ];
    const list = pointables({ bodies, picks, board: 'board', parts: tour });
    expect(list.slice(2).map((item) => item.id)).toEqual(['board-usb', 'board-mcu', 'board', 'led']);
    // 눌러서 고르는 것은 그대로예요: 올릴 수만 있다는 표시가 붙지 않아요.
    expect(list.slice(2).every((item) => item.select === undefined)).toBe(true);
    expect(list[2]).toEqual({ id: 'board-usb', object: 'board', within: 'usb-box' });
  });

  it('구역(설명이 따로인 핀 줄)은 몸체 다음, 눌러서 고르는 것 앞에 놓이고 올릴 수만 있어요', () => {
    const picks = [{ id: 'board-digital', object: 'board', within: 'both-rows' }];
    const around = [
      { id: 'board:IOL', object: 'board', within: 'low-row' },
      { id: 'board:IOH', object: 'board', within: 'high-row' },
    ];
    const list = pointables({ bodies, picks, board: 'board', parts: tour, around });
    expect(list.map((item) => item.id)).toEqual(['board:Y1', 'board:X2', 'board:IOL', 'board:IOH', 'board-digital', 'board']);
    expect(list[2]).toEqual({ id: 'board:IOL', object: 'board', within: 'low-row', select: false });
    // 줄의 둘레에서도 그 줄의 말풍선이 떠요. 누르기는 올릴 수만 있는 것을 건너뛰어서 "디지털 핀"을 골라요.
    expect(tipOf(list[2].id, tour)?.name).toBe('디지털 핀 0~7');
    expect(list.filter((item) => item.select !== false).map((item) => item.id)).toEqual(['board:Y1', 'board-digital']);
  });

  it('보드 전체의 카드가 있는 수업에는 기판을 따로 더하지 않아요', () => {
    const list = pointables({ bodies, picks: [{ id: 'board', object: 'board' }], board: 'board', parts: circuit });
    expect(list.filter((item) => item.id === 'board')).toEqual([{ id: 'board', object: 'board' }]);
  });

  it('보드 전체의 카드가 없는 수업에는 기판을 맨 뒤에 더하고, 올릴 수만 있어요', () => {
    const list = pointables({ bodies, picks: [{ id: 'board-usb', object: 'board', within: 'usb-box' }], board: 'board', parts: tour });
    expect(list.at(-1)).toEqual({ id: 'board', object: 'board', select: false });
    expect(list.map((item) => item.id)).toEqual(['board:Y1', 'board:X2', 'board-usb', 'board']);
  });

  it('점퍼선은 차례를 id로 갖고, 누를 수 있어요', () => {
    const list = pointables({ bodies, picks: [{ id: 'board', object: 'board' }], board: 'board', parts: circuit, wires: ['red', 'black'] });
    expect(list.filter((item) => item.id.startsWith('wire:'))).toEqual([
      { id: 'wire:0', object: 'red' },
      { id: 'wire:1', object: 'black' },
    ]);
  });

  it('넘겨받은 목록은 바꾸지 않아요', () => {
    const picks = [
      { id: 'led', object: 'led' },
      { id: 'board-usb', object: 'board', within: 'usb-box' },
    ];
    pointables({ bodies, picks, board: 'board', parts: tour });
    expect(picks.map((pick) => pick.id)).toEqual(['led', 'board-usb']);
  });
});
