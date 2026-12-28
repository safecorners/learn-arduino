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

type PinChange = [ms: number, level: number];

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

  it('스케치가 없고, 원본의 첫 배선처럼 낱개 LED를 쓰는 브레드보드 보기로 열려요', () => {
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
  ])('연결을 풀면(%s) 그 선이 빠지고 LED가 꺼져요. 다시 이으면 켜져요', (cut, lead) => {
    const { state, lamp, set } = build('breadboard');
    set({ power: true, cut });
    expect([...state.unplugged]).toEqual([lead]);
    expect(lamp.r.level).toBe(0);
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

  function mount(values: Values = {}) {
    const rig = meet.mount({ stage: {} as Stage, values: { ...defaults(meet), ...values } });
    const rec = recordIO();
    const pinChanges: PinChange[] = [];
    let pageNow = 5000;
    let elapsed = 0;
    let seen = 0;
    const frames = (...gaps: number[]) => {
      for (const gap of gaps) {
        pageNow += gap;
        elapsed += gap;
        rig.update(pageNow, gap);
        for (const pin of rec.pins.slice(seen)) pinChanges.push([Math.round(elapsed * 100) / 100, pin.level]);
        seen = rec.pins.length;
      }
    };
    const start = () => {
      elapsed = 0;
      pinChanges.length = 0;
      rig.start(rec.io);
    };
    start();
    return { rig, rec, pinChanges, frames, start };
  }
  const tenMsGaps = (frameCount: number) => [0, ...Array<number>(frameCount - 1).fill(10)];

  it('13번 핀이 간격마다 켜지고 꺼지기를 되풀이해요', () => {
    const { pinChanges, rec, frames } = mount();
    frames(...tenMsGaps(211));
    expect(pinChanges).toEqual([
      [0, 1],
      [1000, 0],
      [2000, 1],
    ]);
    expect(rec.pins.every((pin) => pin.name === 'D13')).toBe(true);
    expect(rec.logs).toEqual(['LED_BUILTIN(13) → HIGH', 'LED_BUILTIN(13) → LOW', 'LED_BUILTIN(13) → HIGH']);
  });

  it('프레임이 60ms 늦어도 다음 깜빡임이 밀리지 않아요 (켜진 뒤 200ms가 지난 첫 프레임에 다시 켜져요)', () => {
    const { pinChanges, frames } = mount({ interval: 100 });
    frames(16.67, 60, 100, 60);
    expect(pinChanges).toEqual([
      [16.67, 1],
      [176.67, 0],
      [236.67, 1],
    ]);
  });

  it('프레임이 느려도 긴 시간 동안 밀려 쌓이지 않아요 (60ms 프레임으로 6초 동안 60번쯤 바뀌어요. 밀리면 50번이에요)', () => {
    const { rec, frames } = mount({ interval: 100 });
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
    expect(again.pinChanges).toEqual(fresh.pinChanges);
    expect(again.pinChanges.length).toBeGreaterThan(3);
  });

  it('멈춘 뒤에는 핀이 바뀌지 않아요', () => {
    const { rig, rec, frames } = mount({ interval: 100 });
    frames(...tenMsGaps(16));
    const before = { pins: rec.pins.length, logs: rec.logs.length, lines: rec.lines.length };
    rig.stop();
    frames(...Array<number>(50).fill(10));
    expect({ pins: rec.pins.length, logs: rec.logs.length, lines: rec.lines.length }).toEqual(before);
  });

  it('실행한 줄을 스케치 순서대로 강조해요 (setup()의 pinMode 줄은 빼요)', () => {
    const { rec, frames } = mount();
    frames(...tenMsGaps(116));
    expect(rec.lines.map(({ snippet, nth }) => `${snippet}#${nth}`)).toEqual([
      'digitalWrite(LED_BUILTIN, HIGH)#0',
      'delay(#0',
      'digitalWrite(LED_BUILTIN, LOW)#0',
      'delay(#1',
    ]);
  });

  it('digitalWrite 줄을 잠깐 보여 준 뒤 delay 줄로 넘어가요 (간격의 절반, 길어도 120ms)', () => {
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
    const { rig, pinChanges, frames } = mount({ interval: 100 });
    frames(0, 10);
    rig.setValues({ ...defaults(meet), interval: 300 });
    frames(...Array<number>(48).fill(10));
    expect(pinChanges).toEqual([
      [0, 1],
      [100, 0],
      [400, 1],
    ]);
  });
});

describe('blink: 깜빡이는 속도 바꾸기', () => {
  function run(values: Values, ms: number, view: CircuitView = 'module') {
    const runtime = createRuntime(blink, view, {});
    const rec = recordIO();
    const pinChanges: PinChange[] = [];
    let seen = 0;
    runtime.setValues({ ...defaults(blink), ...values });
    runtime.start(rec.io);
    for (let elapsed = 0; elapsed <= ms; elapsed += 10) {
      runtime.update(elapsed, elapsed ? 10 : 0);
      for (const pin of rec.pins.slice(seen)) pinChanges.push([elapsed, pin.level]);
      seen = rec.pins.length;
    }
    return { pinChanges, rec, runtime };
  }

  it('13번 핀이 0.2초 켜지고 0.8초 꺼지기를 되풀이해요', () => {
    const { pinChanges, rec } = run({}, 2100);
    expect(pinChanges).toEqual([
      [0, 1],
      [200, 0],
      [1000, 1],
      [1200, 0],
      [2000, 1],
    ]);
    expect(rec.pins.every((pin) => pin.name === 'D13')).toBe(true);
  });

  it('두 보기에서 똑같이 동작해요', () => {
    expect(run({}, 2100, 'breadboard').pinChanges).toEqual(run({}, 2100, 'module').pinChanges);
  });

  it('값을 바꾸면 그 시간대로 깜빡여요', () => {
    expect(run({ onMs: 500, offMs: 500 }, 1600).pinChanges).toEqual([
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
