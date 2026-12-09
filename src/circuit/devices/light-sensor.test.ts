import { describe, expect, it } from 'vitest';
import layout from '@/scene/uno-layout.json';
import { checkBreadboard } from '../netlist';
import { planWiring } from '../plan';
import type { DeviceEnv } from '../types';
import { AMBIENT, levelOf, lightOn, lightSensor, NOISE } from './light-sensor';

function env() {
  const pins: { name: string; level: number; mode: string }[] = [];
  const device: DeviceEnv = { view: 'module', pin: (name, level, mode) => pins.push({ name, level, mode }), now: () => 0, frame: () => 0, tone() {} };
  return { pins, device };
}

/** 값을 n번 읽어요. */
function readings(values: Record<string, number | string>, n = 40) {
  const { pins, device } = env();
  const part = lightSensor({ ao: 'A0' }).create(device);
  part.setValues?.(values);
  return { part, pins, values: Array.from({ length: n }, () => part.handle.read()) };
}

const mean = (list: number[]) => list.reduce((sum, v) => sum + v, 0) / list.length;

describe('조도센서의 값', () => {
  it('센서에 닿는 빛은 가린 만큼 줄고, 다 가려도 조금은 남아요', () => {
    expect(lightOn(AMBIENT.room, 0)).toBe(0.5);
    expect(lightOn(AMBIENT.room, 1)).toBeCloseTo(0.05);
    expect(lightOn(AMBIENT.room, 0.5)).toBeCloseTo(0.275);
    expect(lightOn(AMBIENT.torch, 0)).toBe(1);
    // 범위를 벗어난 값은 잘라요.
    expect(lightOn(AMBIENT.room, 2)).toBeCloseTo(0.05);
    expect(lightOn(AMBIENT.room, -1)).toBe(0.5);
  });

  it('밝을수록 값이 커요', () => {
    expect(levelOf(0)).toBe(0);
    expect(levelOf(1)).toBe(1010);
    const steps = [0, 0.05, 0.1, 0.275, 0.5, 0.8, 1].map(levelOf);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(new Set(steps).size).toBe(steps.length);
  });

  it('교실에서 가리지 않으면 690 근처, 다 가리면 190 근처예요', () => {
    expect(levelOf(lightOn(AMBIENT.room, 0))).toBe(690);
    expect(levelOf(lightOn(AMBIENT.room, 1))).toBe(194);
    expect(mean(readings({ cover: 0 }).values)).toBeCloseTo(690, -1);
    expect(mean(readings({ cover: 100 }).values)).toBeCloseTo(194, -1);
  });

  it('반쯤 가리면 그 사이예요', () => {
    const half = mean(readings({ cover: 50 }).values);
    expect(half).toBeGreaterThan(250);
    expect(half).toBeLessThan(640);
  });

  it('교실, 창가, 손전등의 순서로 커요', () => {
    const [room, window, torch] = ['room', 'window', 'torch'].map((ambient) => mean(readings({ ambient }).values));
    expect(window).toBeGreaterThan(room + 100);
    expect(torch).toBeGreaterThan(window + 50);
    expect(mean(readings({ ambient: 'window' }).values)).toBeCloseTo(893, -1);
    expect(mean(readings({ ambient: 'torch' }).values)).toBeCloseTo(1010, -1);
  });

  it('손전등을 비춰도 가리면 값이 작아져요', () => {
    expect(mean(readings({ ambient: 'torch', cover: 100 }).values)).toBeLessThan(350);
  });

  it('주변 밝기를 모르는 값이면 교실로 봐요', () => {
    expect(readings({ ambient: 'moon' }).values).toEqual(readings({}).values);
  });

  it('읽을 때마다 조금씩 흔들리지만 폭을 넘지 않아요', () => {
    const { values } = readings({ cover: 0 }, 200);
    expect(new Set(values).size).toBeGreaterThan(5);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(690 - NOISE);
    expect(Math.max(...values)).toBeLessThanOrEqual(690 + NOISE);
  });

  it('값은 0~1023을 벗어나지 않아요', () => {
    for (const ambient of ['room', 'window', 'torch']) {
      for (const cover of [0, 50, 100]) {
        for (const value of readings({ ambient, cover }, 100).values) {
          expect(Number.isInteger(value)).toBe(true);
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThanOrEqual(1023);
        }
      }
    }
  });

  it('다시 시작하면 같은 흔들림이 나와요', () => {
    const { part } = readings({ cover: 0 }, 0);
    const first = Array.from({ length: 10 }, () => part.handle.read());
    part.reset();
    const second = Array.from({ length: 10 }, () => part.handle.read());
    expect(second).toEqual(first);
  });

  it('읽을 때마다 핀의 전압을 알려요', () => {
    const { pins, values } = readings({ cover: 0 }, 3);
    expect(pins.map((p) => [p.name, p.mode])).toEqual([
      ['A0', 'analog'],
      ['A0', 'analog'],
      ['A0', 'analog'],
    ]);
    expect(pins.map((p) => p.level)).toEqual(values.map((v) => v / 1023));
  });

  it('light는 지금 센서에 닿는 빛이에요', () => {
    const { part } = readings({ ambient: 'window', cover: 100 }, 0);
    expect(part.handle.light).toBeCloseTo(0.08);
  });

  it('실험 값의 이름을 바꿀 수 있어요', () => {
    const { device } = env();
    const part = lightSensor({ ao: 'A0' }, { cover: 'hand', ambient: 'place' }).create(device);
    part.setValues?.({ hand: 100, place: 'torch', cover: 0 });
    expect(part.handle.light).toBeCloseTo(0.1);
  });
});

describe('조도센서의 배선', () => {
  const circuit = { sensor: lightSensor({ ao: 'A0' }) };
  const names = new Set(Object.keys(layout.pins));

  it('모듈 보기: VCC, GND, AO를 보드에 이어요', () => {
    const plan = planWiring(circuit, 'module');
    expect(plan.wires.map((w) => [w.lead, w.pin, w.colorName, w.to])).toEqual([
      ['sensor.vcc', '5V', '빨강', '조도센서 VCC'],
      ['sensor.gnd', 'GND.2', '검정', '조도센서 GND'],
      ['sensor.ao', 'A0', '파랑', '조도센서 AO'],
    ]);
    expect(plan.intro).toContain('DO는 잇지 않아요');
    for (const wire of plan.wires) expect(names.has(wire.pin)).toBe(true);
  });

  it('브레드보드 보기: 5V → CdS → (A0, 10kΩ) → GND', () => {
    const plan = planWiring(circuit, 'breadboard');
    expect(plan.wires.map((w) => [w.lead, w.pin, w.colorName, w.hole])).toEqual([
      ['sensor.vcc', '5V', '빨강', { col: 12, row: 'f' }],
      ['sensor.ao', 'A0', '파랑', { col: 13, row: 'f' }],
      ['sensor.gnd', 'GND.2', '검정', { col: 17, row: 'f' }],
    ]);
    const { legs } = circuit.sensor.footprint('breadboard');
    expect(legs).toEqual([
      { part: 'CdS 광센서', holes: [{ col: 12, row: 'j' }, { col: 13, row: 'j' }] },
      { part: '10kΩ 저항', holes: [{ col: 13, row: 'h' }, { col: 17, row: 'h' }] },
    ]);
    expect(checkBreadboard(circuit)).toEqual([]);
  });

  it('두 보기의 보드 핀이 같아요', () => {
    const pinsOf = (view: 'module' | 'breadboard') => planWiring(circuit, view).wires.map((w) => w.pin).sort();
    expect(pinsOf('module')).toEqual(pinsOf('breadboard'));
  });

  it('시작하는 칸을 옮길 수 있어요', () => {
    const moved = { sensor: lightSensor({ ao: 'A0' }, { at: 20 }) };
    expect(planWiring(moved, 'breadboard').wires.map((w) => w.hole?.col)).toEqual([20, 21, 25]);
    expect(checkBreadboard(moved)).toEqual([]);
  });
});
