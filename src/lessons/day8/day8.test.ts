import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { TimeStripHandle } from '@/circuit/devices/time-strip';
import type { TrafficLight } from '@/circuit/devices/traffic';
import { planWiring } from '@/circuit/plan';
import { createRuntime } from '@/circuit/runtime';
import { recordIO } from '@/circuit/testing';
import type { CircuitView } from '@/circuit/types';
import { viewsOf } from '@/circuit/views';
import { progressOf } from '@/lib/progress';
import { serialBaud, sketchSource } from '@/lib/sketch';
import { lessons } from '../index';
import { defaults, type CircuitLesson, type Values } from '../types';
import { day8 } from './index';
import { millisConcept } from './millis-concept';
import { millisTrafficIndependent } from './millis-traffic-independent';
import { millisTrafficRed } from './millis-traffic-red';

const fixture = (file: string) =>
  readFileSync(fileURLToPath(new URL(`../__fixtures__/sketches/${file}`, import.meta.url)), 'utf8').replace(/\n$/, '');

/** 한 순간에 켜져 있는 불빛을 r, y, g 글자로 (모두 꺼지면 "") */
const litOf = (lamp: TrafficLight, wired: readonly ('r' | 'y' | 'g')[]) =>
  wired.filter((light) => lamp[light].level).join('');

/**
 * 수업을 가상 시간으로 돌려요. 화면처럼 프레임(16ms)마다 시계를 돌리고,
 * 불빛이 바뀐 순간과 시리얼로 온 줄을 시각과 함께 적어요.
 */
function run(lesson: CircuitLesson, values: Values, ms: number, { view = 'module' as CircuitView, frame = 16 } = {}) {
  const runtime = createRuntime(lesson, view, { setValue() {} });
  const rec = recordIO();
  runtime.setValues({ ...defaults(lesson), ...values });
  runtime.start(rec.io);
  const lamp = runtime.devices.lamp.handle as TrafficLight;
  const wired = lesson === millisTrafficIndependent ? (['r', 'y', 'g'] as const) : (['r'] as const);
  const lit: [number, string][] = [];
  for (let t = 0; t <= ms; t += frame) {
    runtime.update(t, t ? frame : 0);
    const now = litOf(lamp, wired);
    if (lit.at(-1)?.[1] !== now) lit.push([t, now]);
  }
  /** t(ms)에 켜져 있던 불빛 */
  const at = (t: number) => [...lit].reverse().find(([when]) => when <= t)?.[1];
  return { rec, lit, at };
}

describe('8일차 묶음', () => {
  it('세 수업이 원본의 순서로 있고, 모두 진도에 들어가요', () => {
    expect(day8.lessons.map((lesson) => lesson.id)).toEqual(['millis-concept', 'millis-traffic-red', 'millis-traffic-independent']);
    expect(progressOf(day8.lessons, [], {}).total).toBe(3);
    expect(progressOf(lessons, [], {}).total).toBeGreaterThanOrEqual(24);
  });

  it('스케치가 원본과 같아요', () => {
    expect(sketchSource(millisTrafficRed, defaults(millisTrafficRed))).toBe(fixture('millis_traffic_red.ino'));
    expect(sketchSource(millisTrafficIndependent, defaults(millisTrafficIndependent))).toBe(
      fixture('millis_traffic_independent.ino'),
    );
    expect(millisConcept.code).toBeUndefined();
  });

  it('신호등은 원본대로 R-D13, Y-D12, G-D11에 이어요', () => {
    const pins = (lesson: CircuitLesson) =>
      Object.fromEntries(planWiring(lesson.circuit, 'module').wires.filter((wire) => wire.to.startsWith('신호등')).map((wire) => [wire.to, wire.pin]));
    expect(pins(millisTrafficIndependent)).toMatchObject({ '신호등 R': 'D13', '신호등 Y': 'D12', '신호등 G': 'D11' });
    expect(pins(millisTrafficRed)).toMatchObject({ '신호등 R': 'D13' });
    for (const lesson of day8.lessons) expect(viewsOf(lesson), lesson.id).toEqual(['module', 'breadboard']);
  });
});

describe('millis()와 경과 시간 이해하기', () => {
  const show = (values: Values) => {
    const runtime = createRuntime(millisConcept, 'module', { setValue() {} });
    const all = { ...defaults(millisConcept), ...values };
    millisConcept.constrain?.(all, Object.keys(values)[0] ?? '');
    runtime.setValues(all);
    return {
      red: Boolean((runtime.devices.lamp.handle as TrafficLight).r.level),
      strip: (runtime.devices.clock.handle as TimeStripHandle).state,
      values: all,
    };
  };

  it('5000ms에 켜고 지금이 6500ms이면 1500ms가 지났고, 빨간불은 켜져 있어요', () => {
    const { red, strip } = show({});
    expect(strip).toEqual({ changedAt: 5000, now: 6500, wait: 3000 });
    expect(strip.now - strip.changedAt).toBe(1500);
    expect(red).toBe(true);
  });

  it('3000ms가 지나는 순간 빨간불이 꺼져요', () => {
    expect(show({ now: 7900 }).red).toBe(true);
    expect(show({ now: 8000 }).red).toBe(false);
    expect(show({ now: 8000, wait: 4000 }).red).toBe(true);
  });

  it('지금 시각은 켠 시각보다 앞설 수 없어요', () => {
    expect(show({ now: 2000 }).values.now).toBe(5000);
    expect(show({ changedAt: 7000 }).values.now).toBe(7000);
  });
});

describe('빨간불을 1초마다 바꾸기', () => {
  it('켜진 채로 시작해 1초마다 바뀌고, 바뀔 때만 시각을 보내요', () => {
    const { lit, rec } = run(millisTrafficRed, {}, 3500, { frame: 10 });
    expect(lit).toEqual([
      [0, 'r'],
      [1000, ''],
      [2000, 'r'],
      [3000, ''],
    ]);
    expect(rec.serial).toEqual(['changed at(ms):1000', 'changed at(ms):2000', 'changed at(ms):3000']);
    expect(serialBaud(sketchSource(millisTrafficRed, defaults(millisTrafficRed)))).toBe(115200);
  });

  it('간격을 바꾸면 그 간격으로 바뀌어요', () => {
    const { rec } = run(millisTrafficRed, { interval: 500 }, 1600, { frame: 10 });
    expect(rec.serial).toEqual(['changed at(ms):500', 'changed at(ms):1000', 'changed at(ms):1500']);
  });

  it('화면의 프레임(16ms)과 상관없이 loop()가 쉬지 않고 돌아서 제때 바뀌어요', () => {
    const { rec } = run(millisTrafficRed, {}, 2100);
    expect(rec.serial).toEqual(['changed at(ms):1000', 'changed at(ms):2000']);
  });
});

describe('세 불빛을 각자의 간격으로 깜빡이기', () => {
  it('원본의 표처럼 켜져요', () => {
    const { at } = run(millisTrafficIndependent, {}, 3200, { frame: 10 });
    expect(at(0)).toBe('');
    expect(at(500)).toBe('r');
    expect(at(1000)).toBe('y');
    expect(at(1500)).toBe('ryg');
    expect(at(2000)).toBe('g');
    expect(at(3000)).toBe('y');
  });

  it('빨강의 간격만 바꿔도 노랑과 초록의 간격은 그대로예요', () => {
    const changes = (values: Values, light: 'r' | 'y' | 'g') => {
      const { lit } = run(millisTrafficIndependent, values, 6100, { frame: 10 });
      const times: number[] = [];
      for (let i = 1; i < lit.length; i++) {
        if (lit[i - 1][1].includes(light) !== lit[i][1].includes(light)) times.push(lit[i][0]);
      }
      return times;
    };
    expect(changes({ redInterval: 2000 }, 'r')).toEqual([2000, 4000, 6000]);
    expect(changes({ redInterval: 2000 }, 'y')).toEqual(changes({}, 'y'));
    expect(changes({ redInterval: 2000 }, 'g')).toEqual(changes({}, 'g'));
    expect(changes({}, 'g')).toEqual([1500, 3000, 4500, 6000]);
  });

  it('시리얼이 없어서 핀이 바뀐 기록을 남겨요', () => {
    const { rec } = run(millisTrafficIndependent, {}, 1100, { frame: 10 });
    expect(rec.serial).toEqual([]);
    expect(rec.logs.filter((line) => line.includes('→'))).toEqual(['redPin(13) → HIGH', 'redPin(13) → LOW', 'yellowPin(12) → HIGH']);
  });
});
