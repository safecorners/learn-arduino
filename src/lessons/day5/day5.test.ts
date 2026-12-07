import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkBreadboard } from '@/circuit/netlist';
import { planWiring } from '@/circuit/plan';
import { createRuntime } from '@/circuit/runtime';
import { recordIO } from '@/circuit/testing';
import type { CircuitView } from '@/circuit/types';
import { viewsOf } from '@/circuit/views';
import { addSample, judge, NO_RECORD } from '@/lib/measure';
import { serialBaud, sketchLines, sketchSource } from '@/lib/sketch';
import { readLight, SITUATIONS } from '../day4/sketch';
import { defaults, type CircuitLesson, type Values } from '../types';
import { conditionHolds } from './circuit';
import { day5 } from './index';
import { smartLightCondition } from './smart-light-condition';
import { smartLightMeasure } from './smart-light-measure';
import { smartStreetlight } from './smart-streetlight';

const fixture = (file: string) =>
  readFileSync(fileURLToPath(new URL(`../__fixtures__/sketches/${file}`, import.meta.url)), 'utf8').replace(/\n$/, '');

const LESSONS = [smartLightMeasure, smartLightCondition, smartStreetlight];

/** 시리얼 한 줄의 센서값: "light:690" 또는 "light:690\tthreshold:500" */
const lightOf = (line: string) => Number(/^light:(\d+)/.exec(line)![1]);

/**
 * 수업을 가상 시간으로 돌려요. 빨간불(D11)에 쓴 값과 시리얼 줄을 순서대로 적어요.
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
  /** [시각, 시리얼 줄] */
  const sent: [number, string][] = [];
  let seen = 0;
  for (let t = 0; t <= ms; t += 5) {
    const next = change?.(t);
    if (next) {
      now = { ...now, ...next };
      runtime.setValues(now);
    }
    runtime.update(t, t === 0 ? 0 : 5);
    for (; seen < rec.serial.length; seen++) sent.push([t, rec.serial[seen]]);
  }
  /** 빨간불에 쓴 값: true = HIGH */
  const red = rec.pins.filter((p) => p.name === 'D11').map((p) => p.level === 1);
  return { runtime, rec, sent, red, light: rec.serial.map(lightOf) };
}

const near = (value: number, target: number, by = 6) => Math.abs(value - target) <= by;

describe('5일차 묶음', () => {
  it('원본의 단계 순서대로 수업 3개예요', () => {
    expect(day5.day).toBe(5);
    expect(day5.title).toBe('조건문과 스마트 가로등');
    expect(day5.lessons.map((lesson) => lesson.id)).toEqual([
      'smart-light-measure',
      'smart-light-condition',
      'smart-streetlight',
    ]);
    expect(day5.lessons.every((lesson) => !lesson.optional)).toBe(true);
  });

  it('모듈 보기가 기본이고 두 보기를 모두 지원해요', () => {
    for (const lesson of LESSONS) expect(viewsOf(lesson)).toEqual(['module', 'breadboard']);
  });

  it('시리얼 모니터의 속도는 115200이에요', () => {
    for (const lesson of LESSONS) expect(serialBaud(sketchSource(lesson, defaults(lesson)))).toBe(115200);
  });

  it('원본 스케치와 같아요', () => {
    expect(sketchSource(smartLightMeasure, defaults(smartLightMeasure))).toBe(fixture('smart_light_measure.ino'));
    expect(sketchSource(smartStreetlight, defaults(smartStreetlight))).toBe(fixture('smart_streetlight.ino'));
    // 조건을 만드는 수업은 원본 단계에 스케치가 없어요.
    expect(smartLightCondition.source).toEqual({ day: 5, step: 'condition' });
  });
});

describe('센서와 불빛을 함께 놓은 회로', () => {
  const wires = (lesson: CircuitLesson, view: CircuitView) =>
    planWiring(lesson.circuit, view).wires.map((w) => `${w.pin} → ${w.to}`);

  it('모듈 보기: 점퍼선 5개', () => {
    expect(wires(smartLightMeasure, 'module').sort()).toEqual(
      ['5V → 조도센서 VCC', 'A0 → 조도센서 AO', 'D11 → 신호등 R', 'GND.1 → 신호등 GND', 'GND.2 → 조도센서 GND'].sort(),
    );
  });

  it('브레드보드 보기: 점퍼선 5개가 같은 핀에서 나와요', () => {
    const plan = planWiring(smartLightMeasure.circuit, 'breadboard');
    expect(plan.wires.map((w) => w.pin).sort()).toEqual(['5V', 'A0', 'D11', 'GND.1', 'GND.2']);
    for (const wire of plan.wires) expect(wire.hole).toBeTruthy();
  });

  it('두 GND 선은 서로 다른 GND 핀에 꽂아요', () => {
    for (const view of ['module', 'breadboard'] as const) {
      const grounds = planWiring(smartLightMeasure.circuit, view).wires.filter((w) => w.pin.startsWith('GND'));
      expect(grounds).toHaveLength(2);
      expect(new Set(grounds.map((w) => w.pin)).size).toBe(2);
    }
  });

  it('센서의 신호선은 파랑, 빨간불의 신호선은 주황이에요', () => {
    const plan = planWiring(smartLightMeasure.circuit, 'module');
    const colorName = (pin: string) => plan.wires.find((w) => w.pin === pin)!.colorName;
    expect(colorName('A0')).toBe('파랑');
    expect(colorName('D11')).toBe('주황');
  });

  it('브레드보드에서 두 회로의 구멍이 겹치지 않고 회로 검사가 깨끗해요', () => {
    const plan = planWiring(smartLightMeasure.circuit, 'breadboard');
    const holes = plan.wires.map((w) => `${w.hole!.col}${w.hole!.row}`);
    expect(new Set(holes).size).toBe(holes.length);
    expect(checkBreadboard(smartLightMeasure.circuit)).toEqual([]);
  });

  it('세 수업의 배선이 같아요', () => {
    for (const view of ['module', 'breadboard'] as const) {
      for (const lesson of LESSONS) expect(wires(lesson, view)).toEqual(wires(smartLightMeasure, view));
    }
  });
});

describe('smart-light-measure', () => {
  it('0.1초마다 light:값 한 줄을 보내요', () => {
    const { sent, rec } = run(smartLightMeasure, {}, 450);
    expect(sent.map(([t]) => t)).toEqual([0, 100, 200, 300, 400]);
    for (const [, line] of sent) expect(line).toMatch(/^light:\d+$/);
    expect(rec.logs).toEqual([]);
  });

  it('빨간불은 계속 꺼져 있어요: 가려도 켜지지 않아요', () => {
    for (const cover of [0, 100]) {
      const { red, light } = run(smartLightMeasure, { cover }, 2000);
      expect(red).toEqual([false]); // setup()에서 한 번 LOW로 쓰고 그 뒤로는 쓰지 않아요.
      for (const value of light) expect(near(value, cover ? 194 : 690)).toBe(true);
    }
  });

  it('읽는 간격을 바꾸면 스케치와 속도가 따라가요', () => {
    expect(sketchLines(smartLightMeasure, { ...defaults(smartLightMeasure), intervalMs: 500 })).toContain('  delay(500);');
    const { sent } = run(smartLightMeasure, { intervalMs: 500 }, 1100);
    expect(sent.map(([t]) => t)).toEqual([0, 500, 1000]);
  });

  it('측정 기록: 네 상황을 모으고 기준값은 판정하지 않아요', () => {
    const measure = smartLightMeasure.measure!;
    expect(measure.rows).toBe(SITUATIONS);
    expect(measure.threshold).toBeUndefined();
    expect(measure.row({ ...defaults(smartLightMeasure), ambient: 'window' })).toBe('window');
    expect(measure.row({ ...defaults(smartLightMeasure), cover: 100 })).toBe('covered');
    expect(measure.row({ ...defaults(smartLightMeasure), cover: 50 })).toBeNull();
    const { rec } = run(smartLightMeasure, { ambient: 'window' }, 500);
    for (const line of rec.serial) expect(near(measure.read(line)!, 893)).toBe(true);
  });

  it('실행 줄이 스케치에 있어요', () => {
    const { rec } = run(smartLightMeasure, { intervalMs: 1000 }, 2100);
    const shown = rec.lines.map((line) => line.snippet);
    const loop = ['analogRead(lightSensorPin)', 'Serial.print("light:")', 'Serial.println(lightValue)', 'delay('];
    expect(shown.slice(0, 7)).toEqual(['Serial.begin(115200)', 'pinMode(redPin, OUTPUT)', 'digitalWrite(redPin, LOW)', ...loop]);
    const lines = sketchLines(smartLightMeasure, defaults(smartLightMeasure));
    for (const snippet of shown) expect(lines.some((line) => line.includes(snippet!))).toBe(true);
  });
});

describe('조건식', () => {
  it('<: 센서값이 기준값보다 작을 때만 참이에요', () => {
    const values = { threshold: 500, compare: 'lt' };
    expect(conditionHolds(values, 499)).toBe(true);
    expect(conditionHolds(values, 500)).toBe(false);
    expect(conditionHolds(values, 501)).toBe(false);
  });

  it('>: 센서값이 기준값보다 클 때만 참이에요', () => {
    const values = { threshold: 500, compare: 'gt' };
    expect(conditionHolds(values, 499)).toBe(false);
    expect(conditionHolds(values, 500)).toBe(false);
    expect(conditionHolds(values, 501)).toBe(true);
  });
});

describe('smart-light-condition', () => {
  const lines = (values: Values) => sketchLines(smartLightCondition, { ...defaults(smartLightCondition), ...values });

  it('기본값의 스케치: 측정 스케치에 기준값과 if/else를 더한 것', () => {
    const code = lines({});
    expect(code).toContain('const int threshold = 500;');
    expect(code).toContain('  if (lightValue < threshold) {');
    expect(code).toContain('    digitalWrite(redPin, HIGH);');
    expect(code).toContain('  } else {');
    expect(code).toContain('  // 센서값이 기준값보다 작으면 켜고, 아니면 꺼요.');
    // 기준값은 원본 글대로 setup() 위에 있어요.
    expect(code.indexOf('const int threshold = 500;')).toBeLessThan(code.indexOf('void setup() {'));
    // 측정 스케치의 줄은 조건문 자리의 주석만 빼고 그대로 남아 있어요.
    const measure = sketchLines(smartLightMeasure, defaults(smartLightMeasure)).filter(
      (line) => line.trim() && !line.includes('5일차:') && !line.includes('이 위치에 추가'),
    );
    for (const line of measure) expect(code).toContain(line);
  });

  it('고른 기준값과 부등호가 스케치에 들어가요', () => {
    const code = lines({ threshold: 400, compare: 'gt' });
    expect(code).toContain('const int threshold = 400;');
    expect(code).toContain('  if (lightValue > threshold) {');
    expect(code).toContain('  // 센서값이 기준값보다 크면 켜고, 아니면 꺼요.');
    expect(code.join('\n')).not.toContain('{{');
  });

  it('가리면 켜지고 치우면 꺼져요', () => {
    const { red, light } = run(smartLightCondition, {}, 2000, {
      change: (t) => (t === 500 ? { cover: 100 } : t === 1200 ? { cover: 0 } : undefined),
    });
    // setup()의 LOW 한 번, 그 뒤로 loop()마다 한 번
    expect(red.length).toBe(light.length + 1);
    const lit = red.slice(1);
    light.forEach((value, i) => expect(lit[i]).toBe(value < 500));
    expect(lit.slice(0, 5)).toEqual([false, false, false, false, false]);
    expect(lit.slice(5, 12).every(Boolean)).toBe(true);
    expect(lit.slice(12).some(Boolean)).toBe(false);
  });

  it('>를 고르면 반대로 움직여요: 밝을 때 켜지고 가리면 꺼져요', () => {
    expect(run(smartLightCondition, { compare: 'gt' }, 1000).red.slice(1).every(Boolean)).toBe(true);
    expect(run(smartLightCondition, { compare: 'gt', cover: 100 }, 1000).red.slice(1).some(Boolean)).toBe(false);
  });

  it('기준값이 두 범위 밖이면 계속 꺼져 있거나 켜져 있어요', () => {
    for (const cover of [0, 100]) {
      expect(run(smartLightCondition, { threshold: 100, cover }, 1000).red.some(Boolean)).toBe(false);
      expect(run(smartLightCondition, { threshold: 900, cover }, 1000).red.slice(1).every(Boolean)).toBe(true);
    }
  });

  it('시리얼 줄은 측정 스케치와 같은 모양이라 측정 기록이 읽어요', () => {
    const { rec } = run(smartLightCondition, {}, 500);
    for (const line of rec.serial) expect(readLight(line)).not.toBeNull();
  });

  it('측정 기록이 이 수업의 기준값으로 판정해요', () => {
    const measure = smartLightCondition.measure!;
    expect(measure.threshold).toEqual({ key: 'threshold', between: ['covered', 'room'] });
    let record = NO_RECORD;
    for (const cover of [0, 100]) {
      const values = { ...defaults(smartLightCondition), cover };
      for (const line of run(smartLightCondition, { cover }, 1000).rec.serial) {
        record = addSample(record, measure.row(values)!, measure.read(line)!);
      }
    }
    const between = measure.threshold!.between;
    expect(judge(record, between, 500).kind).toBe('between');
    expect(judge(record, between, 100).kind).toBe('outside');
    expect(judge(record, between, 900).kind).toBe('outside');
  });

  it('실행 줄: 참이면 HIGH 줄, 아니면 else의 LOW 줄을 지나요', () => {
    const order = (cover: number) =>
      run(smartLightCondition, { cover, intervalMs: 1000 }, 1900).rec.lines.map((line) => [line.snippet, line.nth]);
    const tail = [
      ['Serial.print("light:")', 0],
      ['Serial.println(lightValue)', 0],
      ['delay(', 0],
    ];
    const setup = [
      ['Serial.begin(115200)', 0],
      ['pinMode(redPin, OUTPUT)', 0],
      ['digitalWrite(redPin, LOW)', 0],
    ];
    const head = [['analogRead(lightSensorPin)', 0], ['if (lightValue', 0]];
    expect(order(100).slice(0, 9)).toEqual([...setup, ...head, ['digitalWrite(redPin, HIGH)', 0], ...tail]);
    // else 쪽의 LOW는 스케치에서 둘째로 나오는 줄이에요 (첫째는 setup()).
    expect(order(0).slice(0, 9)).toEqual([...setup, ...head, ['digitalWrite(redPin, LOW)', 1], ...tail]);
    const code = lines({});
    const lows = code.flatMap((line, i) => (line.includes('digitalWrite(redPin, LOW)') ? [i] : []));
    expect(lows).toHaveLength(2);
    expect(lows[1]).toBeGreaterThan(code.indexOf('  } else {'));
  });
});

describe('smart-streetlight', () => {
  it('시리얼 줄: light와 threshold가 탭으로 나뉜 한 줄', () => {
    const { sent } = run(smartStreetlight, { cover: 100 }, 450);
    expect(sent.map(([t]) => t)).toEqual([0, 100, 200, 300, 400]);
    for (const [, line] of sent) expect(line).toMatch(/^light:\d+\tthreshold:500$/);
    expect(near(lightOf(sent[0][1]), 194)).toBe(true);
  });

  it('기준값을 바꾸면 스케치와 시리얼 줄이 따라가요', () => {
    expect(sketchLines(smartStreetlight, { ...defaults(smartStreetlight), threshold: 300 })).toContain(
      'const int threshold = 300;',
    );
    for (const line of run(smartStreetlight, { threshold: 300 }, 300).rec.serial) expect(line).toMatch(/\tthreshold:300$/);
  });

  it('가리면 켜지고, 치우면 꺼져요', () => {
    const { red, light } = run(smartStreetlight, {}, 2000, {
      change: (t) => (t === 500 ? { cover: 100 } : t === 1200 ? { cover: 0 } : undefined),
    });
    expect(red.length).toBe(light.length); // setup()에서는 쓰지 않고 loop()마다 한 번 써요.
    light.forEach((value, i) => expect(red[i]).toBe(value < 500));
    expect(red.slice(0, 5).some(Boolean)).toBe(false);
    expect(red.slice(5, 12).every(Boolean)).toBe(true);
    expect(red.slice(12).some(Boolean)).toBe(false);
  });

  it('빛을 비추면 꺼진 채로 있어요', () => {
    for (const ambient of ['torch', 'window']) {
      expect(run(smartStreetlight, { ambient }, 1500).red.some(Boolean)).toBe(false);
    }
  });

  it('손전등을 비춰도 다 가리면 켜져요', () => {
    expect(run(smartStreetlight, { ambient: 'torch', cover: 100 }, 1500).red.every(Boolean)).toBe(true);
  });

  it('반쯤 가리면 센서값이 기준값을 오가서 불빛이 흔들려요', () => {
    const { red, light } = run(smartStreetlight, { cover: 50 }, 10_000);
    expect(Math.min(...light)).toBeLessThan(500);
    expect(Math.max(...light)).toBeGreaterThanOrEqual(500);
    expect(red.some(Boolean)).toBe(true);
    expect(red.every(Boolean)).toBe(false);
    // 켜짐과 꺼짐이 여러 번 바뀌어요.
    const flips = red.filter((on, i) => i > 0 && on !== red[i - 1]).length;
    expect(flips).toBeGreaterThan(5);
  });

  it('부등호를 >로 바꾸면 반대로 움직여요', () => {
    expect(sketchLines(smartStreetlight, { ...defaults(smartStreetlight), compare: 'gt' })).toContain(
      '  if (lightValue > threshold) {',
    );
    expect(run(smartStreetlight, { compare: 'gt' }, 1000).red.every(Boolean)).toBe(true);
    expect(run(smartStreetlight, { compare: 'gt', cover: 100 }, 1000).red.some(Boolean)).toBe(false);
  });

  it('기준값이 범위 밖이면 가려도 켜지지 않거나, 치워도 꺼지지 않아요', () => {
    expect(run(smartStreetlight, { threshold: 100, cover: 100 }, 1000).red.some(Boolean)).toBe(false);
    expect(run(smartStreetlight, { threshold: 900 }, 1000).red.every(Boolean)).toBe(true);
  });

  it('실행 줄: 측정 → 판단 → 출력 → 시리얼 → delay', () => {
    const order = (cover: number) =>
      run(smartStreetlight, { cover, intervalMs: 1000 }, 1900).rec.lines.map((line) => line.snippet);
    const serial = ['Serial.print("light:")', 'Serial.print(lightValue)', 'Serial.print("\\tthreshold:")', 'Serial.println(threshold)'];
    const start = ['Serial.begin(115200)', 'pinMode(redPin, OUTPUT)', 'analogRead(lightSensorPin)', 'if (lightValue'];
    expect(order(100).slice(0, 10)).toEqual([...start, 'digitalWrite(redPin, HIGH)', ...serial, 'delay(']);
    expect(order(0).slice(0, 10)).toEqual([...start, 'digitalWrite(redPin, LOW)', ...serial, 'delay(']);
    const code = sketchLines(smartStreetlight, defaults(smartStreetlight));
    for (const snippet of [...order(0), ...order(100)]) {
      expect(code.filter((line) => line.includes(snippet!)).length).toBeGreaterThanOrEqual(1);
    }
    // 강조하는 줄은 스케치에 하나씩만 있어요 (delay와 light 출력 줄도).
    for (const snippet of [...start, ...serial, 'digitalWrite(redPin, HIGH)', 'digitalWrite(redPin, LOW)']) {
      expect(code.filter((line) => line.includes(snippet)).length).toBe(1);
    }
  });

  it('핀 표시: A0는 전압으로, D11은 켜짐·꺼짐으로 알려요', () => {
    const { rec } = run(smartStreetlight, { cover: 100 }, 250);
    expect(new Set(rec.pins.map((p) => `${p.name}:${p.mode}`))).toEqual(new Set(['A0:analog', 'D11:digital']));
  });

  it('멈췄다 다시 실행하면 처음부터 같은 값이 나와요', () => {
    const { runtime, rec } = run(smartStreetlight, { cover: 50 }, 1100);
    const first = [...rec.serial];
    runtime.stop();
    rec.serial.length = 0;
    runtime.start(rec.io);
    for (let t = 0; t <= 1100; t += 5) runtime.update(t, t === 0 ? 0 : 5);
    expect(rec.serial).toEqual(first);
  });

  it('두 보기의 시리얼 줄과 불빛이 같아요', () => {
    for (const cover of [0, 50, 100]) {
      const module = run(smartStreetlight, { cover }, 3000, { view: 'module' });
      const breadboard = run(smartStreetlight, { cover }, 3000, { view: 'breadboard' });
      expect(breadboard.rec.serial).toEqual(module.rec.serial);
      expect(breadboard.red).toEqual(module.red);
    }
  });
});
