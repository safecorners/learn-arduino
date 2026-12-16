import { describe, expect, it } from 'vitest';
import { clampSerialHeight, dragSerialHeight, layoutOf, OPEN_LAYOUT, SERIAL_HEIGHT, stepSerialHeight } from './layout';

describe('화면 틀의 접은 상태', () => {
  it('저장한 적이 없으면 목록과 패널이 모두 펴져 있어요', () => {
    expect(layoutOf(null)).toEqual(OPEN_LAYOUT);
    expect(layoutOf(undefined)).toEqual({ nav: true, panel: true, serialHeight: 150 });
  });

  it('접어 둔 것을 그대로 읽어요', () => {
    expect(layoutOf({ nav: false, panel: true })).toMatchObject({ nav: false, panel: true });
    expect(layoutOf({ nav: false, panel: false })).toMatchObject({ nav: false, panel: false });
  });

  it('일부만 저장되어 있으면 나머지는 펴 둬요', () => {
    expect(layoutOf({ panel: false })).toMatchObject({ nav: true, panel: false });
    expect(layoutOf({})).toEqual(OPEN_LAYOUT);
  });

  it('엉뚱한 값은 펴진 것으로 봐요', () => {
    expect(layoutOf('closed')).toEqual(OPEN_LAYOUT);
    expect(layoutOf(0)).toEqual(OPEN_LAYOUT);
    expect(layoutOf({ nav: 'no', panel: 0 })).toEqual(OPEN_LAYOUT);
    expect(layoutOf([false, false])).toEqual(OPEN_LAYOUT);
  });
});

describe('시리얼 모니터의 높이', () => {
  it('80px에서 480px 사이이고 기본은 150px, 키보드의 한 걸음은 16px이에요', () => {
    expect(SERIAL_HEIGHT).toEqual({ min: 80, max: 480, base: 150, step: 16 });
    expect(OPEN_LAYOUT.serialHeight).toBe(150);
  });

  it('범위를 벗어난 높이는 끝에 맞춰요', () => {
    expect(clampSerialHeight(300)).toBe(300);
    expect(clampSerialHeight(79)).toBe(80);
    expect(clampSerialHeight(-40)).toBe(80);
    expect(clampSerialHeight(481)).toBe(480);
    expect(clampSerialHeight(99999)).toBe(480);
  });

  it('소수는 가까운 정수로 맞춰요', () => {
    expect(clampSerialHeight(212.4)).toBe(212);
    expect(clampSerialHeight(212.5)).toBe(213);
  });

  it('숫자가 아니면 기본 높이예요', () => {
    for (const value of [undefined, null, '300', NaN, Infinity, -Infinity, {}, [], true]) expect(clampSerialHeight(value), String(value)).toBe(150);
  });

  it('키보드로 16px씩 바꾸고 끝에서 멈춰요', () => {
    expect(stepSerialHeight(150, 1)).toBe(166);
    expect(stepSerialHeight(stepSerialHeight(150, 1), 1)).toBe(182);
    expect(stepSerialHeight(150, -1)).toBe(134);
    expect(stepSerialHeight(470, 1)).toBe(480);
    expect(stepSerialHeight(480, 1)).toBe(480);
    expect(stepSerialHeight(90, -1)).toBe(80);
    expect(stepSerialHeight(80, -1)).toBe(80);
  });

  it('손잡이를 위로 끌면 높아지고 아래로 끌면 낮아져요', () => {
    expect(dragSerialHeight(150, -100)).toBe(250);
    expect(dragSerialHeight(150, 40)).toBe(110);
    expect(dragSerialHeight(150, 0)).toBe(150);
  });

  it('끌어도 범위를 넘지 않아요', () => {
    expect(dragSerialHeight(150, -2000)).toBe(480);
    expect(dragSerialHeight(150, 2000)).toBe(80);
  });

  it('저장한 높이를 읽어요', () => {
    expect(layoutOf({ serialHeight: 300 })).toEqual({ nav: true, panel: true, serialHeight: 300 });
    expect(layoutOf({ nav: false, panel: false, serialHeight: 96 })).toEqual({ nav: false, panel: false, serialHeight: 96 });
  });

  it('높이를 저장하기 전의 값(접은 상태만 있음)은 기본 높이로 읽어요', () => {
    expect(layoutOf({ nav: false, panel: true })).toEqual({ nav: false, panel: true, serialHeight: 150 });
  });

  it('잘못 저장된 높이는 범위에 맞추거나 기본 높이로 읽어요', () => {
    expect(layoutOf({ serialHeight: 5000 }).serialHeight).toBe(480);
    expect(layoutOf({ serialHeight: 1 }).serialHeight).toBe(80);
    expect(layoutOf({ serialHeight: '300' }).serialHeight).toBe(150);
    expect(layoutOf({ serialHeight: null }).serialHeight).toBe(150);
  });
});

describe('창이 낮아서 실행 기록이 정한 높이보다 낮게 보일 때', () => {
  it('내리면 보이는 높이에서 바로 낮아져요', () => {
    expect(stepSerialHeight(235, -1, 480)).toBe(219);
    expect(dragSerialHeight(235, 40, 480)).toBe(195);
  });

  it('올리거나 제자리에 두면 더 높일 자리가 없으니 정한 높이를 지켜요', () => {
    expect(stepSerialHeight(235, 1, 480)).toBe(480);
    expect(dragSerialHeight(235, 0, 480)).toBe(480);
    expect(dragSerialHeight(235, -40, 480)).toBe(480);
  });

  it('정한 높이보다 더 높이 끌면 그 높이예요', () => {
    expect(dragSerialHeight(235, -100, 300)).toBe(335);
  });

  it('정한 높이가 그대로 보이면 보통 때와 같아요', () => {
    expect(stepSerialHeight(150, 1, 150)).toBe(166);
    expect(dragSerialHeight(150, -40, 150)).toBe(190);
    expect(dragSerialHeight(150, 40, 150)).toBe(110);
  });
});
