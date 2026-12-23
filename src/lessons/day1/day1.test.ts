import { describe, expect, it } from 'vitest';
import { planWiring } from '@/circuit/plan';
import { createRuntime, type RuntimeHooks } from '@/circuit/runtime';
import { recordIO } from '@/circuit/testing';
import type { CircuitView } from '@/circuit/types';
import { viewLabel, viewsOf, resolveView, wiringOf } from '@/circuit/views';
import { sketchSource } from '@/lib/sketch';
import type { Stage } from '@/scene/stage';
import { defaults, isVisible, type Values } from '../types';
import { blink } from './blink';
import { circuit } from './circuit';
import { meet } from './meet';

describe('circuit: 전기가 흐르는 길 만들기', () => {
  function build(view: CircuitView) {
    const state = { power: true, unplugged: new Set<string>() };
    const hooks: RuntimeHooks = {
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
    const runtime = createRuntime(circuit, 'breadboard', {});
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
    expect(wiringOf(meet, undefined)).toBeUndefined();
  });

  /** 수업의 동작만 만들어 화면처럼 프레임마다 돌려요. meet은 3D 부품을 만들지 않아서 장면 없이 돌아가요. */
  function mount(values: Values = {}) {
    const rig = meet.mount({ stage: {} as Stage, values: { ...defaults(meet), ...values } });
    const rec = recordIO();
    /** 13번 핀이 바뀐 때: [실행한 뒤 흐른 시간(ms), HIGH면 1] */
    const at: [number, number][] = [];
    let now = 5000; // 화면이 주는 시각처럼 0이 아닌 값에서 시작해요.
    let t = 0;
    let seen = 0;
    /** 프레임 간격(ms)마다 한 프레임씩 돌려요. 화면처럼 now는 간격을 더해 가고 dt는 그 간격이에요. */
    const frames = (...gaps: number[]) => {
      for (const gap of gaps) {
        now += gap;
        t += gap;
        rig.update(now, gap);
        for (const pin of rec.pins.slice(seen)) at.push([Math.round(t * 100) / 100, pin.level]);
        seen = rec.pins.length;
      }
    };
    const start = () => {
      t = 0;
      at.length = 0;
      rig.start(rec.io);
    };
    start();
    return { rig, rec, at, frames, start };
  }
  /** 10ms 프레임 count개. 첫 프레임은 실행한 바로 그때(0ms)예요. */
  const steady = (count: number) => [0, ...Array<number>(count - 1).fill(10)];

  it('13번 핀이 간격마다 켜지고 꺼지기를 되풀이해요', () => {
    const { at, rec, frames } = mount();
    frames(...steady(211));
    expect(at).toEqual([
      [0, 1],
      [1000, 0],
      [2000, 1],
    ]);
    expect(rec.pins.every((pin) => pin.name === 'D13')).toBe(true);
    expect(rec.logs).toEqual(['LED_BUILTIN(13) → HIGH', 'LED_BUILTIN(13) → LOW', 'LED_BUILTIN(13) → HIGH']);
  });

  it('프레임이 늦어도 다음 깜빡임이 밀리지 않아요', () => {
    const { at, frames } = mount({ interval: 100 });
    frames(16.67, 60, 100, 60);
    expect(at).toEqual([
      // 1번째 프레임에 켜져요.
      [16.67, 1],
      // 100ms 뒤의 첫 프레임인 3번째 프레임이에요(켜진 뒤 160ms). 이 프레임은 60ms 늦었어요.
      [176.67, 0],
      // 스케치대로면 켜진 뒤 200ms에 다시 켜지니, 4번째 프레임(220ms)에 켜져야 해요.
      // 늦은 프레임에서 100ms를 다시 재면 260ms를 기다려서 이 프레임에 켜지지 않아요.
      [236.67, 1],
    ]);
  });

  it('프레임이 느려도 긴 시간 동안 밀려 쌓이지 않아요', () => {
    const { rec, frames } = mount({ interval: 100 });
    // 60ms 프레임 100개(6초)예요. 100ms마다 바뀌면 60번쯤 바뀌어요. 프레임마다 밀리면 120ms마다 바뀌어 50번이에요.
    frames(...Array<number>(100).fill(60));
    expect(rec.pins.length).toBeGreaterThanOrEqual(59);
    expect(rec.pins.length).toBeLessThanOrEqual(61);
  });

  it('멈췄다 다시 실행해도 처음부터 같은 박자예요', () => {
    const gaps = [16.67, 60, 100, 60, 33.33, 100, 100];
    const fresh = mount({ interval: 100 });
    fresh.frames(...gaps);

    const again = mount({ interval: 100 });
    again.frames(16.67, 100, 33.33);
    again.rig.stop();
    again.start();
    again.frames(...gaps);
    expect(again.at).toEqual(fresh.at);
    expect(again.at.length).toBeGreaterThan(3);
  });

  it('멈춘 뒤에는 핀이 바뀌지 않아요', () => {
    const { rig, rec, frames } = mount({ interval: 100 });
    frames(...steady(16));
    const before = { pins: rec.pins.length, logs: rec.logs.length, lines: rec.lines.length };
    rig.stop();
    frames(...Array<number>(50).fill(10));
    expect({ pins: rec.pins.length, logs: rec.logs.length, lines: rec.lines.length }).toEqual(before);
  });

  it('실행한 줄을 스케치 순서대로 강조해요', () => {
    const { rec, frames } = mount();
    frames(...steady(116));
    // setup()의 pinMode 줄은 강조하지 않아요.
    expect(rec.lines.map(({ snippet, nth }) => `${snippet}#${nth}`)).toEqual([
      'digitalWrite(LED_BUILTIN, HIGH)#0',
      'delay(#0',
      'digitalWrite(LED_BUILTIN, LOW)#0',
      'delay(#1',
    ]);
  });

  it('digitalWrite 줄을 잠깐 보여 준 뒤 delay 줄로 넘어가요 (간격의 절반, 길어도 120ms)', () => {
    /** delay 줄을 처음 강조한 때(ms) */
    const delayShownAt = (interval: number) => {
      const { rec, frames } = mount({ interval });
      for (let t = 0; t <= 300; t += 10) {
        frames(t ? 10 : 0);
        if (rec.lines.some((line) => line.snippet === 'delay(')) return t;
      }
      return null;
    };
    expect(delayShownAt(1000)).toBe(120);
    expect(delayShownAt(100)).toBe(50);
  });

  it('실행 중에 간격을 바꾸면 다음 delay부터 새 간격이에요', () => {
    const { rig, at, frames } = mount({ interval: 100 });
    frames(0, 10);
    rig.setValues({ ...defaults(meet), interval: 300 });
    frames(...Array<number>(48).fill(10));
    // 처음 delay는 100ms 그대로이고, 그다음 delay가 300ms예요.
    expect(at).toEqual([
      [0, 1],
      [100, 0],
      [400, 1],
    ]);
  });
});

describe('blink: 깜빡이는 속도 바꾸기', () => {
  /** 가상 시간으로 돌리며 13번 핀이 바뀐 시각을 적어요. */
  function run(values: Values, ms: number, view: CircuitView = 'module') {
    const runtime = createRuntime(blink, view, {});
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
    expect(rec.pins.every((pin) => pin.name === 'D13')).toBe(true);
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
    expect(isVisible(color, 'breadboard')).toBe(true);
    expect(isVisible(color, 'module')).toBe(false);
  });
});
