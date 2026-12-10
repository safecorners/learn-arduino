import { describe, expect, it } from 'vitest';
import type { TrafficLight } from '@/circuit/devices/traffic';
import { checkBreadboard } from '@/circuit/netlist';
import { planWiring } from '@/circuit/plan';
import { createRuntime } from '@/circuit/runtime';
import { recordIO } from '@/circuit/testing';
import type { CircuitView } from '@/circuit/types';
import { hasSound, partsOf, resolveView, stageViewOf, viewsOf } from '@/circuit/views';
import { routeParams } from '@/lib/controls';
import { progressOf } from '@/lib/progress';
import { serialBaud, sketchLines, sketchSource } from '@/lib/sketch';
import { readDistance } from '../day7/circuit';
import { lessons } from '../index';
import { defaults, type CircuitLesson, type Values } from '../types';
import { extra } from './index';
import { lightFor, parkingLight } from './parking-light';

/** 한 순간에 켜져 있는 불빛을 r, y, g 글자로 (모두 꺼지면 "") */
type Lit = string;
/** 그 시각부터 바꿀 실험 값 */
type Change = [at: number, values: Values];

/**
 * 수업을 가상 시간으로 돌려요. 화면처럼 프레임(16ms)마다 시계를 돌리고,
 * 켜져 있는 불빛이 바뀐 순간만 [시각, 불빛]으로 적어요.
 */
function run(lesson: CircuitLesson, values: Values, ms: number, { view = 'module', changes = [] }: { view?: CircuitView; changes?: Change[] } = {}) {
  const runtime = createRuntime(lesson, view, { setValue() {} });
  const rec = recordIO();
  const lamp = runtime.devices.lamp.handle as TrafficLight;
  const lit = (): Lit => (['r', 'y', 'g'] as const).filter((light) => lamp[light].level).join('');
  let now: Values = { ...defaults(lesson), ...values };
  runtime.setValues(now);
  runtime.start(rec.io);
  const at: [number, Lit][] = [];
  const pending = [...changes];
  const frame = 16;
  for (let t = 0; t <= ms; t += frame) {
    while (pending.length && pending[0][0] <= t) {
      now = { ...now, ...pending.shift()![1] };
      runtime.setValues(now);
    }
    runtime.update(t, t === 0 ? 0 : frame);
    if (at.at(-1)?.[1] !== lit()) at.push([t, lit()]);
  }
  return { at, rec, lines: rec.serial, colors: at.map(([, light]) => light) };
}

describe('"더 해 보기" 묶음', () => {
  it('노브 수업 뒤에 주차 신호등이 오고, 둘 다 원본에 없는 선택 활동이에요', () => {
    expect(extra.day).toBeUndefined();
    expect(extra.lessons.map((lesson) => [lesson.id, lesson.optional, lesson.source])).toEqual([
      ['knob', true, undefined],
      ['parking-light', true, undefined],
    ]);
    expect(lessons.at(-1)!.id).toBe('parking-light');
  });

  it('진도에 들어가지 않아요', () => {
    expect(progressOf(extra.lessons, [], {}).total).toBe(0);
    expect(progressOf(lessons, ['parking-light'], {}).done).toBe(progressOf(lessons, [], {}).done);
  });
});

describe('parking-light: 거리에 따라 바뀌는 주차 신호등', () => {
  it('조건식: 가까운 쪽부터 묻고, 경계의 값은 먼 쪽 불빛이에요', () => {
    const values = defaults(parkingLight);
    expect([14.9, 15, 29.9, 30].map((distance) => lightFor(values, distance))).toEqual(['r', 'y', 'y', 'g']);
    const source = sketchSource(parkingLight, values);
    expect(source).toContain('if (distance < nearDistance) {');
    expect(source).toContain('} else if (distance < farDistance) {');
    expect(source).toContain('const int nearDistance = 15;');
    expect(source).toContain('const int farDistance = 30;');
  });

  it('10cm는 빨강, 20cm는 노랑, 40cm는 초록이고 한 번에 한 불빛만 켜져요', () => {
    for (const [distance, light] of [[10, 'r'], [20, 'y'], [40, 'g']] as const) {
      const { colors, lines } = run(parkingLight, { distance }, 900);
      expect(colors, `${distance}cm`).toEqual(['', light]);
      expect(readDistance(lines[0]), `${distance}cm`).toBeCloseTo(distance, 0);
    }
  });

  it('30cm는 29.7cm쯤으로 읽혀서 기준 30보다 작아 노랑이에요', () => {
    const { colors, lines } = run(parkingLight, { distance: 30 }, 600);
    expect(colors.at(-1)).toBe('y');
    expect(readDistance(lines[0])).toBeLessThan(30);
    expect(run(parkingLight, { distance: 31 }, 600).colors.at(-1)).toBe('g');
  });

  it('실행 중에 책을 옮기면 불빛이 바뀌어요', () => {
    const { colors, at } = run(parkingLight, { distance: 40 }, 2400, {
      changes: [[800, { distance: 20 }], [1600, { distance: 8 }]],
    });
    expect(colors).toEqual(['', 'g', 'y', 'r']);
    expect(at[2][0]).toBeGreaterThanOrEqual(800);
    expect(at[3][0]).toBeGreaterThanOrEqual(1600);
  });

  it('기준 거리를 바꾸면 같은 거리에서도 불빛이 달라져요', () => {
    const { colors } = run(parkingLight, { distance: 20 }, 1800, {
      changes: [[600, { nearDistance: 25 }], [1200, { nearDistance: 10, farDistance: 18 }]],
    });
    expect(colors).toEqual(['', 'y', 'r', 'g']);
  });

  it('응답이 없으면 세 불빛을 모두 끄고 NO_ECHO를 보내요. 다시 마주 보면 켜져요', () => {
    const { colors, lines, rec } = run(parkingLight, { distance: 20 }, 2400, {
      changes: [[700, { target: 'none' }], [1500, { target: 'face' }]],
    });
    expect(colors).toEqual(['', 'y', '', 'y']);
    expect(lines).toContain('NO_ECHO');
    expect(lines.at(-1)).toMatch(/^distance:/);
    expect(rec.lines.map((line) => line.snippet)).toContain('return;');
    expect(run(parkingLight, { distance: 20, target: 'tilted' }, 600).colors).toEqual(['']);
  });

  it('가지마다 강조하는 줄이 스케치의 그 가지 안에 있어요', () => {
    const source = sketchLines(parkingLight, defaults(parkingLight));
    /** 조건 줄부터 닫는 중괄호 전까지가 그 가지예요. */
    const branch = (head: string) => {
      const from = source.findIndex((line) => line.includes(head));
      const to = source.findIndex((line, i) => i > from && line.trim().startsWith('}'));
      return [from, to] as const;
    };
    const cases: [Values, string][] = [
      [{ target: 'none' }, 'if (duration == 0) {'],
      [{ distance: 10 }, 'if (distance < nearDistance) {'],
      [{ distance: 20 }, '} else if (distance < farDistance) {'],
      [{ distance: 40 }, '} else {'],
    ];
    for (const [values, head] of cases) {
      const { rec } = run(parkingLight, values, 500);
      const [from, to] = branch(head);
      const writes = rec.lines.filter((line) => line.snippet?.startsWith('digitalWrite(') && !line.snippet.includes('trigPin'));
      expect(writes.length, head).toBeGreaterThanOrEqual(3);
      for (const { snippet, nth } of writes) {
        const found = source.map((line, i) => (line.includes(snippet!) ? i : -1)).filter((i) => i >= 0);
        expect(found[nth], `${head} · ${snippet} #${nth}`).toBeGreaterThan(from);
        expect(found[nth], `${head} · ${snippet} #${nth}`).toBeLessThan(to);
      }
    }
  });

  it('nearDistance가 farDistance보다 작게 유지돼요: 넘어가면 반대쪽을 1cm 밀어요', () => {
    const push = (values: Values, changed: string) => {
      const next = { ...defaults(parkingLight), ...values };
      parkingLight.constrain!(next, changed);
      return [next.nearDistance, next.farDistance];
    };
    expect(push({ farDistance: 12 }, 'farDistance')).toEqual([11, 12]);
    expect(push({ nearDistance: 45 }, 'nearDistance')).toEqual([45, 46]);
    expect(push({ nearDistance: 30 }, 'nearDistance')).toEqual([30, 31]);
    expect(push({ nearDistance: 20 }, 'nearDistance')).toEqual([20, 30]);
    // 두 값의 범위(5~45, 10~50) 안에서는 밀린 값도 늘 범위 안이에요.
    const [near, far] = parkingLight.params.filter((param) => param.type === 'range');
    if (near.type !== 'range' || far.type !== 'range') throw new Error('기준 거리는 슬라이더예요.');
    expect(near.max + 1).toBeLessThanOrEqual(far.max);
    expect(far.min - 1).toBeGreaterThanOrEqual(near.min);
  });

  it('시리얼 모니터는 115200 baud이고, 소리 단추는 없어요', () => {
    expect(serialBaud(sketchSource(parkingLight, defaults(parkingLight)))).toBe(115200);
    expect(hasSound(parkingLight)).toBe(false);
  });

  it('두 보기의 동작이 같아요', () => {
    const changes: Change[] = [[500, { distance: 45 }], [1100, { distance: 12 }], [1500, { target: 'none' }]];
    const module = run(parkingLight, { distance: 25 }, 2000, { changes });
    const breadboard = run(parkingLight, { distance: 25 }, 2000, { view: 'breadboard', changes });
    expect(breadboard.lines).toEqual(module.lines);
    expect(breadboard.at).toEqual(module.at);
  });

  it('모듈 보기로 열리고, 5V는 센서만 써서 전원 레일 없이 선 8가닥이에요', () => {
    expect(viewsOf(parkingLight)).toEqual(['module', 'breadboard']);
    expect(resolveView(parkingLight, null)).toBe('module');
    for (const view of viewsOf(parkingLight)) {
      const plan = planWiring(parkingLight.circuit, view);
      expect(plan.wires.map((wire) => wire.pin), view).toEqual(['D11', 'D12', 'D13', 'GND.1', '5V', 'D2', 'D3', 'GND.2']);
      expect(plan.wires.filter((wire) => wire.source), view).toEqual([]);
    }
    expect(checkBreadboard(parkingLight.circuit)).toEqual([]);
  });

  it('부품 카드는 보드, 신호등, 센서이고, 기준 거리는 스케치 값과 신호등의 카드에, 책과 온도는 센서의 조작 카드에 놓여요', () => {
    expect(stageViewOf(parkingLight, 'module')).toBe('direct');
    expect(stageViewOf(parkingLight, 'breadboard')).toBe('bench');
    expect(partsOf(parkingLight, 'module').map((part) => part.id)).toEqual(['board', 'lamp', 'sonar']);
    expect(partsOf(parkingLight, 'breadboard').map((part) => part.id)).toEqual(['board', 'breadboard', 'lamp', 'sonar']);
    const routed = routeParams(parkingLight, defaults(parkingLight), 'module', ['board', 'lamp', 'sonar']);
    expect(routed.sketch.map((param) => param.key)).toEqual(['nearDistance', 'farDistance', 'intervalMs']);
    // 측정 간격은 재는 부품(센서)에, 두 기준 거리는 반응하는 부품(신호등)에 함께 보여요.
    expect(routed.byPart.sonar.map((param) => param.key)).toEqual(['distance', 'target', 'temperature', 'intervalMs']);
    expect(routed.byPart.lamp.map((param) => param.key)).toEqual(['nearDistance', 'farDistance']);
  });
});
