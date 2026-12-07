import { describe, expect, it } from 'vitest';
import { planWiring } from '@/circuit/plan';
import { createRuntime, type RuntimeHooks } from '@/circuit/runtime';
import { recordIO } from '@/circuit/testing';
import type { CircuitView } from '@/circuit/types';
import { viewLabel, viewsOf, resolveView } from '@/circuit/views';
import { sketchSource } from '@/lib/sketch';
import { defaults, isVisible, type Values } from '../types';
import { blink } from './blink';
import { circuit } from './circuit';
import { meet } from './meet';

describe('circuit: 전기가 흐르는 길 만들기', () => {
  function build(view: CircuitView) {
    const state = { power: true, unplugged: new Set<string>() };
    const hooks: RuntimeHooks = {
      setValue() {},
      power: (on) => (state.power = on),
      wire: (lead, plugged) => (plugged ? state.unplugged.delete(lead) : state.unplugged.add(lead)),
    };
    const runtime = createRuntime(circuit, view, hooks);
    const lamp = runtime.devices.lamp.handle as { r: { level: number } };
    const set = (values: Values) => runtime.setValues({ ...defaults(circuit), ...values });
    return { state, lamp, set };
  }

  it('스케치가 없고, 브레드보드 보기로 열려요', () => {
    expect(circuit.code).toBeUndefined();
    expect(resolveView(circuit, null)).toBe('breadboard');
    expect(viewsOf(circuit).map((view) => viewLabel(circuit, view))).toEqual(['모듈', '브레드보드']);
  });

  it.each(['breadboard', 'module'] as const)('%s 보기: 처음에는 USB 전원이 꺼져 있고 LED도 꺼져 있어요', (view) => {
    const { state, lamp, set } = build(view);
    set({});
    expect(state.power).toBe(false);
    expect(lamp.r.level).toBe(0);
    expect(state.unplugged.size).toBe(0);
  });

  it.each(['breadboard', 'module'] as const)('%s 보기: 전원을 켜면 LED가 켜져요', (view) => {
    const { state, lamp, set } = build(view);
    set({ power: true });
    expect(state.power).toBe(true);
    expect(lamp.r.level).toBe(1);
  });

  it.each([
    ['vcc', 'lamp.r'],
    ['gnd', 'lamp.gnd'],
  ])('연결을 풀면(%s) 그 선이 빠지고 LED가 꺼져요', (cut, lead) => {
    const { state, lamp, set } = build('breadboard');
    set({ power: true, cut });
    expect([...state.unplugged]).toEqual([lead]);
    expect(lamp.r.level).toBe(0);
    // 다시 이으면 켜져요.
    set({ power: true, cut: 'none' });
    expect(state.unplugged.size).toBe(0);
    expect(lamp.r.level).toBe(1);
  });

  it('전원이 꺼져 있으면 모두 이어도 켜지지 않아요', () => {
    const { lamp, set } = build('module');
    set({ power: false, cut: 'none' });
    expect(lamp.r.level).toBe(0);
  });

  it('두 보기 모두 5V와 전원 쪽 GND에 꽂아요', () => {
    for (const view of viewsOf(circuit)) {
      expect(planWiring(circuit.circuit, view).wires.map((wire) => [wire.lead, wire.pin, wire.colorName])).toEqual([
        ['lamp.r', '5V', '빨강'],
        ['lamp.gnd', 'GND.2', '검정'],
      ]);
    }
  });

  it('핀 상태를 화면에 내보내지 않아요 (스케치가 다루는 핀이 없어요)', () => {
    const rec = recordIO();
    const runtime = createRuntime(circuit, 'breadboard', { setValue() {} });
    runtime.start(rec.io);
    runtime.setValues({ ...defaults(circuit), power: true });
    expect(rec.pins).toEqual([]);
  });
});

describe('meet: 내 첫 코드 업로드하기', () => {
  it('깜빡임 간격을 바꾸면 두 delay가 함께 바뀌어요', () => {
    const source = sketchSource(meet, { ...defaults(meet), interval: 300 });
    expect(source.match(/delay\(300\);/g)).toHaveLength(2);
  });

  it('보드만 보여 주고 배선이 없어요', () => {
    expect(meet.view).toBe('board');
    expect(meet.wiring).toBeUndefined();
  });
});

describe('blink: 깜빡이는 속도 바꾸기', () => {
  /** 가상 시간으로 돌리며 13번 핀이 바뀐 시각을 적어요. */
  function run(values: Values, ms: number, view: CircuitView = 'module') {
    const runtime = createRuntime(blink, view, { setValue() {} });
    const rec = recordIO();
    const at: [number, number][] = [];
    let seen = 0;
    runtime.setValues({ ...defaults(blink), ...values });
    runtime.start(rec.io);
    // t는 그때까지 흐른 가상 시간(ms)이에요. 첫 프레임은 0ms에서 시작해요.
    for (let t = 0; t <= ms; t += 10) {
      runtime.update(t, t ? 10 : 0);
      for (const pin of rec.pins.slice(seen)) at.push([t, pin.level]);
      seen = rec.pins.length;
    }
    return { at, rec, runtime };
  }

  it('13번 핀이 0.2초 켜지고 0.8초 꺼지기를 되풀이해요', () => {
    const { at, rec } = run({}, 2100);
    expect(at).toEqual([
      [0, 1],
      [200, 0],
      [1000, 1],
      [1200, 0],
      [2000, 1],
    ]);
    expect(rec.pins.every((pin) => pin.name === 'D13' && pin.mode === 'digital')).toBe(true);
  });

  it('두 보기에서 똑같이 동작해요', () => {
    expect(run({}, 2100, 'breadboard').at).toEqual(run({}, 2100, 'module').at);
  });

  it('값을 바꾸면 그 시간대로 깜빡여요', () => {
    expect(run({ onMs: 500, offMs: 500 }, 1600).at).toEqual([
      [0, 1],
      [500, 0],
      [1000, 1],
      [1500, 0],
    ]);
  });

  it('실행한 줄을 스케치 순서대로 강조해요', () => {
    const { rec } = run({}, 1100);
    expect(rec.lines.map(({ snippet, nth }) => `${snippet}#${nth}`)).toEqual([
      'pinMode(LED_BUILTIN, OUTPUT)#0',
      'digitalWrite(LED_BUILTIN, HIGH)#0',
      'delay(#0',
      'digitalWrite(LED_BUILTIN, LOW)#0',
      'delay(#1',
      'digitalWrite(LED_BUILTIN, HIGH)#0',
      'delay(#0',
    ]);
  });

  it('멈추면 LED가 꺼져요', () => {
    const { runtime } = run({}, 100);
    const led = runtime.devices.led.handle as { level: number };
    expect(led.level).toBe(1);
    runtime.stop();
    expect(led.level).toBe(0);
  });

  it('주석의 초 단위 시간이 값을 따라가요', () => {
    const source = sketchSource(blink, { ...defaults(blink), onMs: 1500, offMs: 50 });
    expect(source).toContain('delay(1500);   // 1.5초 켜진 상태로 기다리기');
    expect(source).toContain('delay(50);   // 0.05초 꺼진 상태로 기다리기');
  });

  it('모듈 보기는 "보드만"이고 점퍼선이 없어요. 브레드보드 보기는 13번 핀에 LED를 달아요', () => {
    expect(viewsOf(blink).map((view) => viewLabel(blink, view))).toEqual(['보드만', '브레드보드']);
    expect(resolveView(blink, null)).toBe('module');
    expect(planWiring(blink.circuit, 'module').wires).toEqual([]);
    expect(planWiring(blink.circuit, 'breadboard').wires.map((wire) => wire.pin)).toEqual(['D13', 'GND.1']);
  });

  it('LED 색은 브레드보드 보기에서만 고를 수 있어요', () => {
    const color = blink.params.find((param) => param.key === 'color')!;
    const values = defaults(blink);
    expect(isVisible(color, values, 'breadboard')).toBe(true);
    expect(isVisible(color, values, 'module')).toBe(false);
  });
});
