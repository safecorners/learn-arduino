import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkBreadboard } from '@/circuit/netlist';
import { planWiring } from '@/circuit/plan';
import { createRuntime } from '@/circuit/runtime';
import { recordIO } from '@/circuit/testing';
import type { CircuitView } from '@/circuit/types';
import { viewsOf } from '@/circuit/views';
import { serialBaud, sketchLines, sketchSource } from '@/lib/sketch';
import { defaults, type CircuitLesson, type Values } from '../types';
import { day4 } from './index';
import { lightMeasure, SITUATIONS, situationOf } from './light-measure';
import { lightSensorRead } from './light-sensor-read';
import { readLight } from './sketch';

const SOURCE = readFileSync(
  fileURLToPath(new URL('../__fixtures__/sketches/light_sensor_read.ino', import.meta.url)),
  'utf8',
).replace(/\n$/, '');

/**
 * 수업을 가상 시간으로 돌려요. 시리얼로 온 줄을 [시각, 값]으로 적어요.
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
  let now = { ...defaults(lesson), ...values };
  runtime.setValues(now);
  runtime.start(rec.io);
  const readings: [number, number][] = [];
  let seen = 0;
  for (let t = 0; t <= ms; t += 5) {
    const next = change?.(t);
    if (next) {
      now = { ...now, ...next };
      runtime.setValues(now);
    }
    runtime.update(t, t === 0 ? 0 : 5);
    for (; seen < rec.serial.length; seen++) readings.push([t, readLight(rec.serial[seen])!]);
  }
  return { runtime, rec, readings, values: readings.map(([, value]) => value) };
}

const near = (value: number, target: number, by = 6) => Math.abs(value - target) <= by;

describe('4일차 묶음', () => {
  it('원본의 단계 순서대로 수업 2개예요', () => {
    expect(day4.day).toBe(4);
    expect(day4.title).toBe('조도센서로 빛 읽기');
    expect(day4.lessons.map((lesson) => lesson.id)).toEqual(['light-sensor-read', 'light-measure']);
    expect(day4.lessons.every((lesson) => !lesson.optional)).toBe(true);
  });

  it('두 수업은 같은 회로와 같은 스케치를 써요', () => {
    for (const view of ['module', 'breadboard'] as const) {
      const wires = (lesson: CircuitLesson) => planWiring(lesson.circuit, view).wires.map((w) => [w.pin, w.to]);
      expect(wires(lightMeasure)).toEqual(wires(lightSensorRead));
    }
    expect(lightMeasure.code).toBe(lightSensorRead.code);
  });

  it('둘째 수업의 스케치도 원본 light_sensor_read.ino와 같아요', () => {
    // 원본 단계에 스케치가 없어서(앞 단계의 코드를 그대로 사용) source.file은 적지 않았어요.
    expect(lightMeasure.source).toEqual({ day: 4, step: 'measure' });
    expect(sketchSource(lightMeasure, defaults(lightMeasure))).toBe(SOURCE);
    expect(sketchSource(lightSensorRead, defaults(lightSensorRead))).toBe(SOURCE);
  });

  it('모듈 보기가 기본이고 두 보기를 모두 지원해요', () => {
    for (const lesson of [lightSensorRead, lightMeasure]) expect(viewsOf(lesson)).toEqual(['module', 'breadboard']);
  });

  it('배선: 5V, GND, A0', () => {
    const plan = planWiring(lightSensorRead.circuit, 'module');
    expect(plan.wires.map((w) => `${w.pin} → ${w.to}`)).toEqual([
      '5V → 조도센서 VCC',
      'GND.2 → 조도센서 GND',
      'A0 → 조도센서 AO',
    ]);
    expect(checkBreadboard(lightSensorRead.circuit)).toEqual([]);
  });

  it('시리얼 모니터의 속도는 115200이에요', () => {
    expect(serialBaud(sketchSource(lightSensorRead, defaults(lightSensorRead)))).toBe(115200);
  });
});

describe('light-sensor-read', () => {
  it('0.5초마다 light:값 한 줄을 보내요', () => {
    const { rec, readings } = run(lightSensorRead, {}, 2100);
    expect(readings.map(([t]) => t)).toEqual([0, 500, 1000, 1500, 2000]);
    for (const line of rec.serial) expect(line).toMatch(/^light:\d+$/);
    // 스케치가 보낸 글만 나와요. 핀이 바뀐 기록은 남기지 않아요.
    expect(rec.logs).toEqual([]);
  });

  it('가리지 않으면 690 근처이고, 줄마다 조금씩 달라요', () => {
    const { values } = run(lightSensorRead, {}, 10_000);
    expect(values).toHaveLength(21);
    for (const value of values) expect(near(value, 690)).toBe(true);
    expect(new Set(values).size).toBeGreaterThan(3);
  });

  it('A0를 전압으로 알려요', () => {
    const { rec, values } = run(lightSensorRead, {}, 600);
    expect(rec.pins.map((p) => [p.name, p.mode])).toEqual([
      ['A0', 'analog'],
      ['A0', 'analog'],
    ]);
    expect(rec.pins.map((p) => Math.round(p.level * 1023))).toEqual(values);
    // 690/1023 × 5V ≈ 3.4V
    expect(rec.pins[0].level * 5).toBeCloseTo(3.37, 1);
  });

  it('다 가리면 190 근처로 작아져요', () => {
    const { values } = run(lightSensorRead, { cover: 100 }, 3000);
    for (const value of values) expect(near(value, 194)).toBe(true);
  });

  it('반쯤 가리면 그 사이예요', () => {
    const { values } = run(lightSensorRead, { cover: 50 }, 3000);
    for (const value of values) {
      expect(value).toBeGreaterThan(194 + 50);
      expect(value).toBeLessThan(690 - 50);
    }
  });

  it('가릴수록 값이 작아져요', () => {
    const means = [0, 25, 50, 75, 100].map((cover) => {
      const { values } = run(lightSensorRead, { cover }, 5000);
      return values.reduce((sum, v) => sum + v, 0) / values.length;
    });
    expect(means).toEqual([...means].sort((a, b) => b - a));
  });

  it('실행 중에 가리면 다음에 읽는 값부터 달라져요', () => {
    const { readings } = run(lightSensorRead, {}, 2100, { change: (t) => (t === 700 ? { cover: 100 } : undefined) });
    expect(readings.map(([t]) => t)).toEqual([0, 500, 1000, 1500, 2000]);
    expect(readings.slice(0, 2).every(([, v]) => near(v, 690))).toBe(true);
    expect(readings.slice(2).every(([, v]) => near(v, 194))).toBe(true);
  });

  it('읽는 간격을 바꾸면 스케치와 속도가 따라가요', () => {
    expect(sketchLines(lightSensorRead, { ...defaults(lightSensorRead), intervalMs: 100 })).toContain('  delay(100);');
    const { readings } = run(lightSensorRead, { intervalMs: 100 }, 450);
    expect(readings.map(([t]) => t)).toEqual([0, 100, 200, 300, 400]);
  });

  it('실행 중에 간격을 바꾸면 다음 기다림부터 따라가요', () => {
    const { readings } = run(lightSensorRead, {}, 1300, { change: (t) => (t === 600 ? { intervalMs: 100 } : undefined) });
    expect(readings.map(([t]) => t)).toEqual([0, 500, 1000, 1100, 1200, 1300]);
  });

  it('실행 줄이 analogRead, Serial.print, Serial.println, delay를 차례로 지나요', () => {
    const { rec } = run(lightSensorRead, {}, 1100);
    const shown = rec.lines.map((line) => line.snippet);
    const loop = ['analogRead(lightSensorPin)', 'Serial.print("light:")', 'Serial.println(lightValue)', 'delay('];
    expect(shown.slice(0, 5)).toEqual(['Serial.begin(115200)', ...loop]);
    expect(shown.slice(5, 9)).toEqual(loop);
    const lines = sketchLines(lightSensorRead, defaults(lightSensorRead));
    for (const snippet of shown) expect(lines.some((line) => line.includes(snippet!))).toBe(true);
  });

  it('멈췄다 다시 실행하면 처음부터 같은 값이 나와요', () => {
    const { runtime, rec } = run(lightSensorRead, {}, 1100);
    const first = [...rec.serial];
    runtime.stop();
    rec.serial.length = 0;
    runtime.start(rec.io);
    for (let t = 0; t <= 1100; t += 5) runtime.update(t, t === 0 ? 0 : 5);
    expect(rec.serial).toEqual(first);
  });

  it('두 보기에서 같은 값이 나와요', () => {
    for (const cover of [0, 50, 100]) {
      const module = run(lightSensorRead, { cover }, 3000, { view: 'module' });
      const breadboard = run(lightSensorRead, { cover }, 3000, { view: 'breadboard' });
      expect(breadboard.rec.serial).toEqual(module.rec.serial);
    }
  });
});

describe('light-measure', () => {
  it('교실, 창가, 손전등의 순서로 값이 커요', () => {
    const at = (ambient: string) => run(lightMeasure, { ambient }, 3000).values;
    for (const value of at('room')) expect(near(value, 690)).toBe(true);
    for (const value of at('window')) expect(near(value, 893)).toBe(true);
    for (const value of at('torch')) expect(near(value, 1010)).toBe(true);
  });

  it('손전등을 비춰도 가리면 값이 작아져요', () => {
    const { values } = run(lightMeasure, { ambient: 'torch', cover: 100 }, 3000);
    for (const value of values) expect(value).toBeLessThan(350);
  });

  it('기준값은 스케치와 읽는 값에 들어가지 않아요', () => {
    const low = { ...defaults(lightMeasure), threshold: 100 };
    const high = { ...defaults(lightMeasure), threshold: 900 };
    expect(sketchSource(lightMeasure, low)).toBe(sketchSource(lightMeasure, high));
    expect(run(lightMeasure, low, 2000).rec.serial).toEqual(run(lightMeasure, high, 2000).rec.serial);
  });

  describe('측정 기록의 상황', () => {
    const measure = lightMeasure.measure!;

    it('표의 줄은 원본 표의 네 상황이에요', () => {
      expect(measure.rows).toBe(SITUATIONS);
      expect(measure.rows.map((row) => row.label)).toEqual([
        '교실의 평소 밝기',
        '가림판으로 가렸을 때',
        '손전등을 비췄을 때',
        '창가에 놓았을 때',
      ]);
    });

    it('가림판을 치우면 주변 밝기의 상황이에요', () => {
      expect(situationOf({ ambient: 'room', cover: 0 })).toBe('room');
      expect(situationOf({ ambient: 'torch', cover: 0 })).toBe('torch');
      expect(situationOf({ ambient: 'window', cover: 0 })).toBe('window');
      expect(measure.row(defaults(lightMeasure))).toBe('room');
    });

    it('가림판을 끝까지 덮으면 주변 밝기와 상관없이 "가렸을 때"예요', () => {
      for (const ambient of ['room', 'torch', 'window']) expect(situationOf({ ambient, cover: 100 })).toBe('covered');
    });

    it('반만 가린 값은 기록하지 않아요', () => {
      for (const cover of [5, 50, 95]) expect(situationOf({ ambient: 'room', cover })).toBeNull();
      expect(measure.hint).toContain('100%');
    });

    it('모든 상황이 표의 줄에 있어요', () => {
      const ids = new Set(measure.rows.map((row) => row.id));
      const ambient = lightMeasure.params.find((p) => p.key === 'ambient');
      if (ambient?.type !== 'choice') throw new Error('주변 밝기는 선택 값이어야 해요.');
      for (const option of ambient.options) expect(ids.has(situationOf({ ambient: option.value, cover: 0 })!)).toBe(true);
      expect(ids.has('covered')).toBe(true);
      for (const row of measure.threshold!.between) expect(ids.has(row)).toBe(true);
    });

    it('시리얼 줄에서 값을 꺼내요', () => {
      expect(readLight('light:690')).toBe(690);
      expect(readLight('light:0')).toBe(0);
      expect(readLight('업로드 완료.')).toBeNull();
      expect(readLight('light:')).toBeNull();
      expect(readLight('light:12\tthreshold:500')).toBeNull();
    });

    it('스케치가 보낸 줄은 모두 값으로 읽혀요', () => {
      const { rec } = run(lightMeasure, {}, 2100);
      expect(rec.serial.map(measure.read).every((value) => value !== null)).toBe(true);
    });

    it('기준값의 기본값(500)은 교실과 가렸을 때의 사이예요', () => {
      const room = run(lightMeasure, { cover: 0 }, 5000).values;
      const covered = run(lightMeasure, { cover: 100 }, 5000).values;
      const threshold = Number(defaults(lightMeasure)[measure.threshold!.key]);
      expect(threshold).toBeGreaterThan(Math.max(...covered));
      expect(threshold).toBeLessThan(Math.min(...room));
    });
  });
});
