import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { ServoMotor } from '@/circuit/devices/servo';
import type { StateDiagramHandle } from '@/circuit/devices/state-diagram';
import { planWiring } from '@/circuit/plan';
import { createRuntime } from '@/circuit/runtime';
import { recordIO } from '@/circuit/testing';
import type { CircuitView } from '@/circuit/types';
import { hasStateDiagram, partsOf, viewsOf } from '@/circuit/views';
import { progressOf } from '@/lib/progress';
import { serialBaud, sketchSource } from '@/lib/sketch';
import { lessons } from '../index';
import { defaults, holdKeys, type CircuitLesson, type Values } from '../types';
import { doorBasic } from './door-basic';
import { doorButtonDebounce } from './door-button-debounce';
import { doorExtend } from './door-extend';
import { doorStates } from './door-states';
import { day9 } from './index';

const fixture = (file: string) =>
  readFileSync(fileURLToPath(new URL(`../__fixtures__/sketches/${file}`, import.meta.url)), 'utf8').replace(/\n$/, '');

/** 누르고 뗀 시각(ms) */
type Press = [down: number, up: number];

/**
 * 수업을 가상 시간으로 돌려요. 화면처럼 프레임(기본 10ms)마다 시계를 돌리고,
 * presses의 시각이 지난 첫 프레임에 버튼을 누르거나 떼요. 시리얼 줄은 받은 시각과 함께 적어요.
 */
function run(
  lesson: CircuitLesson,
  values: Values,
  ms: number,
  { view = 'module', presses = [], frame = 10 }: { view?: CircuitView; presses?: Press[]; frame?: number } = {},
) {
  const runtime = createRuntime(lesson, view, { setValue() {} });
  const rec = recordIO();
  let now: Values = { ...defaults(lesson), ...values };
  runtime.setValues(now);
  runtime.start(rec.io);
  const sent: [number, string][] = [];
  let seen = 0;
  for (let t = 0; t <= ms; t += frame) {
    const held = presses.some(([down, up]) => t >= down && t < up);
    if (holdKeys(lesson).length && now.pressed !== held) {
      now = { ...now, pressed: held };
      runtime.setValues(now, 'pressed');
    }
    runtime.update(t, t === 0 ? 0 : frame);
    for (; seen < rec.serial.length; seen++) sent.push([t, rec.serial[seen]]);
  }
  return { runtime, rec, sent };
}

/** 시리얼 줄이 처음 나온 시각 */
const when = (sent: [number, string][], line: string, nth = 0) => sent.filter(([, text]) => text === line)[nth]?.[0];

describe('9일차 묶음', () => {
  it('원본의 단계 순서대로 수업 4개이고, 모두 진도에 들어가요', () => {
    expect(day9.day).toBe(9);
    expect(day9.lessons.map((lesson) => lesson.id)).toEqual(['door-states', 'door-button-debounce', 'door-basic', 'door-extend']);
    expect(progressOf(day9.lessons, [], {}).total).toBe(4);
    expect(progressOf(lessons, [], {}).total).toBeGreaterThanOrEqual(28);
  });

  it('스케치가 원본과 같아요', () => {
    expect(sketchSource(doorButtonDebounce, defaults(doorButtonDebounce))).toBe(fixture('door_button_debounce.ino'));
    expect(sketchSource(doorBasic, defaults(doorBasic))).toBe(fixture('door_basic.ino'));
    expect(sketchSource(doorExtend, defaults(doorExtend))).toBe(fixture('door_extend.ino'));
    expect(doorStates.code).toBeUndefined();
    for (const lesson of [doorButtonDebounce, doorBasic, doorExtend]) {
      expect(serialBaud(sketchSource(lesson, defaults(lesson)))).toBe(115200);
    }
  });

  it('버튼은 D7, 서보 신호는 D9에 이어요. 두 보기가 있어요', () => {
    const pins = (lesson: CircuitLesson) => planWiring(lesson.circuit, 'module').wires.map((wire) => `${wire.to}:${wire.pin}`);
    expect(pins(doorBasic).some((p) => p.endsWith(':D7'))).toBe(true);
    expect(pins(doorBasic).some((p) => p.endsWith(':D9'))).toBe(true);
    expect(pins(doorButtonDebounce).some((p) => p.endsWith(':D9'))).toBe(false);
    for (const lesson of day9.lessons) expect(viewsOf(lesson), lesson.id).toEqual(['module', 'breadboard']);
  });

  it('상태 전이도는 선이 없고, 3D 화면 위에 붙은 판으로 보여요', () => {
    expect(hasStateDiagram(doorButtonDebounce)).toBe(false);
    for (const lesson of [doorStates, doorBasic, doorExtend]) {
      expect(hasStateDiagram(lesson)).toBe(true);
      for (const view of ['module', 'breadboard'] as const) expect(partsOf(lesson, view).some((part) => part.id === 'diagram')).toBe(false);
      for (const view of ['module', 'breadboard'] as const) {
        const wires = planWiring(lesson.circuit, view).wires;
        expect(wires.some((wire) => wire.part === 'diagram')).toBe(false);
      }
    }
  });
});

describe('상태 전이표와 전이도 그리기', () => {
  const show = (values: Values) => {
    const runtime = createRuntime(doorStates, 'module', { setValue() {} });
    runtime.setValues({ ...defaults(doorStates), ...values });
    return {
      diagram: (runtime.devices.diagram.handle as StateDiagramHandle).state,
      angle: (runtime.devices.servo.handle as ServoMotor).angle,
    };
  };

  it('닫힘에서 새 눌림: 여는 화살표를 지나 OPEN, 문은 열림 각도', () => {
    const { diagram, angle } = show({ state: 'CLOSED', event: 'press' });
    expect(diagram).toMatchObject({ state: 'CLOSED', fired: 'open', next: 'OPEN', extend: false });
    expect(angle).toBe(90);
  });

  it('열림에서 3초 경과: 닫는 화살표를 지나 CLOSED, 문은 닫힘 각도', () => {
    const { diagram, angle } = show({ state: 'OPEN', event: 'timeout' });
    expect(diagram).toMatchObject({ fired: 'close', next: 'CLOSED' });
    expect(angle).toBe(30);
  });

  it('맞는 화살표가 없으면 그대로예요', () => {
    expect(show({ state: 'CLOSED', event: 'timeout' }).diagram).toMatchObject({ fired: null, next: null });
    expect(show({ state: 'OPEN', event: 'none' }).diagram).toMatchObject({ fired: null, next: null });
    expect(show({ state: 'OPEN', event: 'none' }).angle).toBe(90);
  });

  it('기본 규칙은 열린 동안의 눌림을 무시하고, 시간 연장 규칙은 자기 전이예요', () => {
    expect(show({ state: 'OPEN', event: 'press' }).diagram).toMatchObject({ fired: null, extend: false });
    expect(show({ state: 'OPEN', event: 'press', rule: 'extend' }).diagram).toMatchObject({ fired: 'extend', next: 'OPEN', extend: true });
  });
});

describe('버튼 디바운싱만 확인하기', () => {
  it('누를 때마다 PRESS가 한 번씩 나와요 (접점이 튀어도)', () => {
    const presses: Press[] = [
      [100, 250],
      [400, 550],
      [700, 850],
    ];
    expect(run(doorButtonDebounce, {}, 1200, { presses }).rec.serial).toEqual(['PRESS', 'PRESS', 'PRESS']);
  });

  it('누른 채 유지하면 PRESS가 반복되지 않아요', () => {
    expect(run(doorButtonDebounce, {}, 2000, { presses: [[100, 1900]] }).rec.serial).toEqual(['PRESS']);
  });
});

describe('기본 · 3초 뒤 자동으로 닫기', () => {
  it('누르면 열고, 처음 연 시각에서 3초 뒤 닫아요. 2초 뒤 다시 눌러도 그대로예요', () => {
    const { sent, runtime } = run(doorBasic, {}, 5000, {
      presses: [
        [100, 250],
        [2100, 2250],
      ],
    });
    expect(sent.map(([, line]) => line)).toEqual(['CLOSED -> OPEN', 'OPEN -> CLOSED']);
    const opened = when(sent, 'CLOSED -> OPEN')!;
    const closed = when(sent, 'OPEN -> CLOSED')!;
    expect(closed - opened).toBeGreaterThanOrEqual(3000);
    expect(closed - opened).toBeLessThanOrEqual(3020);
    expect((runtime.devices.servo.handle as ServoMotor).angle).toBe(30);
  });

  it('길게 누른 채로 있어도 닫힌 뒤 저절로 다시 열리지 않아요', () => {
    const { sent } = run(doorBasic, {}, 6000, { presses: [[100, 5900]] });
    expect(sent.map(([, line]) => line)).toEqual(['CLOSED -> OPEN', 'OPEN -> CLOSED']);
  });

  it('열려 있는 동안 전이도에 OPEN과 지난 시간이 보이고, 연 순간 여는 화살표가 밝아요', () => {
    const { runtime } = run(doorBasic, {}, 1000, { presses: [[100, 250]] });
    const diagram = (runtime.devices.diagram.handle as StateDiagramHandle).state;
    expect(diagram.state).toBe('OPEN');
    expect(diagram.fired).toBe('open');
    expect(diagram.note.text).toMatch(/^now − openedAt = \d+ms < $/);
  });
});

describe('확장 · 다시 누르면 시간 연장', () => {
  it('시작하면 STATE:CLOSED, 2초 뒤 다시 누르면 처음부터 약 5초에 닫혀요', () => {
    const { sent } = run(doorExtend, {}, 7000, {
      presses: [
        [100, 250],
        [2100, 2250],
      ],
    });
    expect(sent.map(([, line]) => line)).toEqual(['STATE:CLOSED', 'CLOSED -> OPEN', 'OPEN -> OPEN (timer reset)', 'OPEN -> CLOSED']);
    const opened = when(sent, 'CLOSED -> OPEN')!;
    const closed = when(sent, 'OPEN -> CLOSED')!;
    expect(closed - opened).toBeGreaterThanOrEqual(4950);
    expect(closed - opened).toBeLessThanOrEqual(5050);
  });

  it('누른 채 유지하면 계속 연장되지 않아요', () => {
    const { sent } = run(doorExtend, {}, 6000, { presses: [[100, 5900]] });
    expect(sent.map(([, line]) => line)).toEqual(['STATE:CLOSED', 'CLOSED -> OPEN', 'OPEN -> CLOSED']);
  });
});
