import { describe, expect, it } from 'vitest';
import type { TrafficLight } from '@/circuit/devices/traffic';
import { planWiring } from '@/circuit/plan';
import { createRuntime } from '@/circuit/runtime';
import { recordIO } from '@/circuit/testing';
import type { CircuitView } from '@/circuit/types';
import { resolveView, viewLabel, viewsOf } from '@/circuit/views';
import { sketchLines, sketchSource } from '@/lib/sketch';
import { defaults, type CircuitLesson, type Values } from '../types';
import { day3 } from './index';
import { pwmBreathe } from './pwm-breathe';
import { pwmBrightness } from './pwm-brightness';
import { pwmFadeUp } from './pwm-fade-up';

/** 0, 5, 10, …, 255: for문이 만드는 52개의 값 */
const UP = Array.from({ length: 52 }, (_, i) => i * 5);

/**
 * 수업을 가상 시간으로 돌려요. 5ms마다 빨간불의 밝기(0~255)를 보고, 바뀐 순간만 [시각, 값]으로 적어요.
 * change(t)로 실행 중에 실험 값을 바꿀 수 있어요.
 */
function run(
  lesson: CircuitLesson,
  values: Values,
  ms: number,
  { view = 'module', change }: { view?: CircuitView; change?: (t: number) => Values | undefined } = {},
) {
  const runtime = createRuntime(lesson, view, { setValue() {} });
  const rec = recordIO();
  const lamp = runtime.devices.lamp.handle as TrafficLight;
  const value = () => Math.round(lamp.r.level * 255);
  const at: [number, number][] = [];
  let current = { ...defaults(lesson), ...values };
  runtime.setValues(current);
  runtime.start(rec.io);
  for (let t = 0; t <= ms; t += 5) {
    const next = change?.(t);
    if (next) runtime.setValues((current = { ...current, ...next }));
    runtime.update(t, t ? 5 : 0);
    if (at.at(-1)?.[1] !== value()) at.push([t, value()]);
  }
  /** 스케치가 D11에 쓴 값을 쓴 순서대로 (같은 값을 다시 쓴 것도 포함) */
  const written = () => rec.pins.map((pin) => Math.round(pin.level * 255));
  return { at, rec, runtime, lamp, written };
}

describe('3일차 묶음', () => {
  it('모든 수업이 모듈 보기로 열리고, 두 보기를 지원해요', () => {
    for (const lesson of day3.lessons) {
      expect(resolveView(lesson, null), lesson.id).toBe('module');
      expect(viewsOf(lesson).map((view) => viewLabel(lesson, view)), lesson.id).toEqual(['모듈', '브레드보드']);
    }
  });

  it('수업마다 확인 항목이 2개예요', () => {
    for (const lesson of day3.lessons) expect(lesson.checks, lesson.id).toHaveLength(2);
  });

  it('세 수업 모두 신호등의 R을 PWM이 되는 11번 핀에, GND를 GND에 이어요', () => {
    for (const lesson of day3.lessons as CircuitLesson[]) {
      expect(planWiring(lesson.circuit, 'module').wires.map((wire) => `${wire.pin} → ${wire.to}`), lesson.id).toEqual([
        'D11 → 신호등 R',
        'GND.1 → 신호등 GND',
      ]);
      expect(planWiring(lesson.circuit, 'breadboard').wires.map((wire) => wire.pin), lesson.id).toEqual(['D11', 'GND.1']);
    }
  });

  it('스케치가 쓰는 핀은 모두 PWM 방식으로 나와요', () => {
    for (const lesson of day3.lessons as CircuitLesson[]) {
      const { rec } = run(lesson, {}, 600);
      expect(rec.pins.length, lesson.id).toBeGreaterThan(0);
      expect(new Set(rec.pins.map((pin) => `${pin.name} ${pin.mode}`)), lesson.id).toEqual(new Set(['D11 pwm']));
    }
  });

  it('멈추면 빨간불이 꺼져요', () => {
    for (const lesson of day3.lessons as CircuitLesson[]) {
      const { runtime, lamp } = run(lesson, {}, 300);
      runtime.stop();
      expect(lamp.r.level, lesson.id).toBe(0);
    }
  });
});

describe('pwm-brightness: 숫자로 밝기 조절하기', () => {
  it('기본값 100: 켜져 있는 시간의 비율이 100/255예요', () => {
    const { at, lamp, rec } = run(pwmBrightness, {}, 500);
    expect(at).toEqual([[0, 100]]);
    expect(lamp.r.level).toBeCloseTo(100 / 255);
    expect(rec.pins[0]).toEqual({ name: 'D11', level: 100 / 255, mode: 'pwm' });
  });

  it('값을 바꾸면 스케치의 변수와 밝기가 함께 바뀌어요', () => {
    for (const brightness of [10, 100, 255]) {
      expect(sketchSource(pwmBrightness, { brightness })).toContain(`int brightness = ${brightness};`);
      expect(run(pwmBrightness, { brightness }, 100).at).toEqual([[0, brightness]]);
    }
  });

  it('0이면 꺼져 있어요', () => {
    const { lamp, rec } = run(pwmBrightness, { brightness: 0 }, 100);
    expect(lamp.r.level).toBe(0);
    expect(rec.logs).toEqual(['redPin(11) → 0']);
  });

  it('실행 중에 값을 바꾸면 바로 반영돼요', () => {
    const { at } = run(pwmBrightness, {}, 400, { change: (t) => (t === 200 ? { brightness: 255 } : undefined) });
    expect(at).toEqual([
      [0, 100],
      [200, 255],
    ]);
  });

  it('기록은 핀에 쓴 값이 바뀔 때만 남아요', () => {
    const { rec } = run(pwmBrightness, {}, 1000, { change: (t) => (t === 500 ? { brightness: 10 } : undefined) });
    expect(rec.logs).toEqual(['redPin(11) → 100', 'redPin(11) → 10']);
    // loop()는 쉬지 않고 돌아서 analogWrite 줄을 계속 강조해요.
    expect(rec.lines.at(-1)).toEqual({ snippet: 'analogWrite(redPin, brightness)', nth: 0 });
  });

  it('다시 실행하면 첫 값부터 다시 기록해요', () => {
    const { rec, runtime } = run(pwmBrightness, {}, 100);
    runtime.stop();
    runtime.start(rec.io);
    runtime.update(0, 0);
    expect(rec.logs).toEqual(['redPin(11) → 100', 'redPin(11) → 100']);
  });
});

describe('pwm-fade-up: 조금씩 밝아지는 빛 만들기', () => {
  it('밝기가 0부터 255까지 5씩, 20ms마다 커져요', () => {
    const { at } = run(pwmFadeUp, {}, 1030);
    expect(at.map(([, value]) => value)).toEqual(UP);
    expect(at.map(([t]) => t)).toEqual(UP.map((_, i) => i * 20));
  });

  it('255에서 0.5초 쉬고, 0부터 다시 시작해요', () => {
    const { at } = run(pwmFadeUp, {}, 1600);
    // 마지막 단계의 delay(20) + delay(500) 동안 가장 밝은 채로 있어요.
    expect(at.slice(51, 55)).toEqual([
      [1020, 255],
      [1540, 0],
      [1560, 5],
      [1580, 10],
    ]);
  });

  it('기록에 값의 흐름이 그대로 남아요', () => {
    const { rec, written } = run(pwmFadeUp, {}, 1545);
    expect(rec.logs).toEqual([...UP, 0].map((value) => `redPin(11) → ${value}`));
    expect(written()).toEqual([...UP, 0]);
  });

  it('기다리는 시간을 50으로 바꾸면 스케치와 속도가 따라가요', () => {
    const lines = sketchLines(pwmFadeUp, { ...defaults(pwmFadeUp), stepMs: 50 });
    expect(lines.filter((line) => line.includes('delay('))).toEqual(['    delay(50);', '  delay(500);']);
    const { at } = run(pwmFadeUp, { stepMs: 50 }, 2600);
    expect(at.at(-1)).toEqual([2550, 255]);
  });

  it('쉬는 시간을 0으로 하면 다 밝아지자마자 다시 시작해요', () => {
    const { at } = run(pwmFadeUp, { pauseMs: 0 }, 1100);
    expect(at.slice(51, 53)).toEqual([
      [1020, 255],
      [1040, 0],
    ]);
  });

  it('실행 중에 기다리는 시간을 바꾸면 다음 단계부터 반영돼요', () => {
    const { at } = run(pwmFadeUp, {}, 400, { change: (t) => (t === 100 ? { stepMs: 100 } : undefined) });
    // 100ms에 시작한 단계(25)부터 100ms씩 기다려요.
    expect(at.slice(4, 8)).toEqual([
      [80, 20],
      [100, 25],
      [200, 30],
      [300, 35],
    ]);
  });

  it('for 줄, analogWrite 줄, delay 줄을 차례로 강조해요', () => {
    const { rec } = run(pwmFadeUp, { stepMs: 100 }, 250);
    const shown = rec.lines.map((line) => `${line.snippet}#${line.nth}`);
    const once = shown.filter((line, i) => line !== shown[i - 1]);
    expect(once.slice(0, 7)).toEqual([
      'pinMode(redPin, OUTPUT)#0',
      'for (int brightness#0',
      'analogWrite(redPin, brightness)#0',
      'delay(#0',
      'for (int brightness#0',
      'analogWrite(redPin, brightness)#0',
      'delay(#0',
    ]);
  });
});

describe('pwm-breathe: 숨쉬는 LED 완성하기', () => {
  const DOWN = [...UP].reverse();

  it('한 주기: 0에서 255까지 커진 다음 255에서 0까지 작아져요', () => {
    const { written } = run(pwmBreathe, {}, 2075);
    expect(written()).toEqual([...UP, ...DOWN]);
  });

  it('기본값이면 밝아지는 데 약 1초, 어두워지는 데 약 1초예요', () => {
    const { at } = run(pwmBreathe, {}, 2200);
    const when = (value: number, from = 0) => at.find(([t, v]) => v === value && t >= from)![0];
    expect(when(255)).toBe(1020);
    // 가장 밝은 값은 두 반복문이 한 번씩 써서 두 단계(40ms) 동안 이어져요.
    expect(when(250, 1020)).toBe(1060);
    expect(when(0, 1020)).toBe(2060);
    // 다음 주기는 2080ms에 시작하고, 0도 두 단계 동안 이어져요.
    expect(when(5, 2060)).toBe(2100);
  });

  it('갑자기 꺼지지 않아요: 이웃한 두 값의 차이가 5를 넘지 않아요', () => {
    const values = run(pwmBreathe, {}, 6500).written();
    expect(values.length).toBeGreaterThan(300);
    const jumps = values.slice(1).map((value, i) => Math.abs(value - values[i]));
    expect(Math.max(...jumps)).toBe(5);
  });

  it('기다리는 시간을 따로 바꾸면 스케치의 두 delay와 호흡의 리듬이 따라가요', () => {
    const values = { upMs: 40, downMs: 10 };
    const lines = sketchLines(pwmBreathe, { ...defaults(pwmBreathe), ...values });
    expect(lines.filter((line) => line.includes('delay('))).toEqual(['    delay(40);', '    delay(10);']);

    const { at } = run(pwmBreathe, values, 2700);
    const when = (value: number, from = 0) => at.find(([t, v]) => v === value && t >= from)![0];
    // 밝아지기: 52단계 × 40ms = 2080ms, 어두워지기: 52단계 × 10ms = 520ms
    expect(when(255)).toBe(51 * 40);
    expect(when(0, 2080)).toBe(2080 + 51 * 10);
    expect(when(5, 2600)).toBe(2600 + 40);
  });

  it('둘째 반복문의 줄을 둘째 for, analogWrite, delay로 강조해요', () => {
    const { rec } = run(pwmBreathe, { upMs: 100, downMs: 100 }, 5600);
    const shown = new Set(rec.lines.map((line) => `${line.snippet}#${line.nth}`));
    expect(shown).toEqual(
      new Set([
        'pinMode(redPin, OUTPUT)#0',
        'for (int brightness#0',
        'analogWrite(redPin, brightness)#0',
        'delay(#0',
        'for (int brightness#1',
        'analogWrite(redPin, brightness)#1',
        'delay(#1',
      ]),
    );
    const lines = sketchLines(pwmBreathe, defaults(pwmBreathe));
    expect(lines.filter((line) => line.includes('for (int brightness'))[1]).toContain('brightness -= 5');
  });

  it('브레드보드 보기에서도 똑같이 동작해요', () => {
    expect(run(pwmBreathe, {}, 2075, { view: 'breadboard' }).written()).toEqual([...UP, ...DOWN]);
  });
});
