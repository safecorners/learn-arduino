import { describe, expect, it } from 'vitest';
import { lessons } from '../lessons';
import { blink } from '../lessons/day1/blink';
import { circuit } from '../lessons/day1/circuit';
import { defaults, isCircuitLesson, type CircuitLesson, type Values } from '../lessons/types';
import { createRuntime } from './runtime';
import { beadHeading, wireSignals, type WireSignal, type WireState } from './signals';
import { recordIO } from './testing';
import type { CircuitView } from './types';
import { viewsOf } from './views';

const brief = (signals: readonly WireSignal[]) =>
  Object.fromEntries(signals.map((s) => [s.lead, `${s.tag ?? '-'} ${s.flow ? '흐름' : '멈춤'} ${s.direction}`]));

const pinLevels = (entries: [string, number][] = []) => new Map(entries);

describe('wireSignals: 선마다 꼬리표, 흐름, 방향', () => {
  const lamp = (over: Partial<Record<'vcc' | 'gnd', Partial<WireState>>> = {}): WireState[] => [
    { lead: 'lamp.r', net: '5V', plugged: true, deviceFlowing: true, ...over.vcc },
    { lead: 'lamp.gnd', net: 'GND', plugged: true, deviceFlowing: true, ...over.gnd },
  ];

  it('보드가 일하고 길이 닫혀 있으면 두 선에 흘러요. 5V는 보드에서 나가고 GND는 보드로 돌아와요', () => {
    expect(brief(wireSignals(lamp(), { working: true, pinLevels: pinLevels() }))).toEqual({
      'lamp.r': '5 V 흐름 out',
      'lamp.gnd': 'GND 흐름 in',
    });
  });

  it('보드가 쉬면 꼬리표도 흐름도 없어요. 방향은 그대로예요', () => {
    expect(brief(wireSignals(lamp(), { working: false, pinLevels: pinLevels() }))).toEqual({
      'lamp.r': '- 멈춤 out',
      'lamp.gnd': '- 멈춤 in',
    });
  });

  it('뺀 선은 꼬리표가 없고, 같은 장치의 남은 선은 꼬리표만 남고 흐르지 않아요', () => {
    expect(brief(wireSignals(lamp({ gnd: { plugged: false } }), { working: true, pinLevels: pinLevels() }))).toEqual({
      'lamp.r': '5 V 멈춤 out',
      'lamp.gnd': '- 멈춤 in',
    });
    expect(brief(wireSignals(lamp({ vcc: { plugged: false } }), { working: true, pinLevels: pinLevels() }))).toEqual({
      'lamp.r': '- 멈춤 out',
      'lamp.gnd': 'GND 멈춤 in',
    });
  });

  it('장치가 흐르지 않는다고 하면 꽂혀 있어도 흐르지 않아요', () => {
    const off = lamp({ vcc: { deviceFlowing: false }, gnd: { deviceFlowing: false } });
    expect(brief(wireSignals(off, { working: true, pinLevels: pinLevels() }))).toEqual({
      'lamp.r': '5 V 멈춤 out',
      'lamp.gnd': 'GND 멈춤 in',
    });
  });

  it('신호선의 꼬리표는 핀의 값이에요. 적히지 않은 핀은 LOW예요', () => {
    const wires: WireState[] = [
      { lead: 'led.led', net: 'D13', plugged: true, deviceFlowing: true },
      { lead: 'led.gnd', net: 'GND', plugged: true, deviceFlowing: true },
    ];
    expect(brief(wireSignals(wires, { working: true, pinLevels: pinLevels([['D13', 1]]) }))['led.led']).toBe('HIGH 흐름 out');
    expect(brief(wireSignals(wires, { working: true, pinLevels: pinLevels([['D13', 0]]) }))['led.led']).toBe('LOW 흐름 out');
    expect(brief(wireSignals(wires, { working: true, pinLevels: pinLevels() }))['led.led']).toBe('LOW 흐름 out');
  });

  it('다른 장치의 선이 빠져도 이 장치의 흐름은 그대로예요', () => {
    const wires: WireState[] = [
      { lead: 'a.r', net: '5V', plugged: true, deviceFlowing: true },
      { lead: 'a.gnd', net: 'GND', plugged: true, deviceFlowing: true },
      { lead: 'b.g', net: 'D9', plugged: true, deviceFlowing: true },
      { lead: 'b.gnd', net: 'GND', plugged: false, deviceFlowing: true },
    ];
    expect(brief(wireSignals(wires, { working: true, pinLevels: pinLevels([['D9', 1]]) }))).toEqual({
      'a.r': '5 V 흐름 out',
      'a.gnd': 'GND 흐름 in',
      'b.g': 'HIGH 멈춤 out',
      'b.gnd': '- 멈춤 in',
    });
  });
});

describe('circuit: 전원과 선 빼기를 따라요', () => {
  const VIEWS = ['breadboard', 'module'] as const;
  function signalsOf(view: CircuitView, values: Values) {
    const runtime = createRuntime(circuit, view, {});
    runtime.setValues({ ...defaults(circuit), ...values });
    return brief(runtime.signals());
  }

  it.each(VIEWS)('%s 보기: 처음(전원 꺼짐)에는 꼬리표도 흐름도 없어요', (view) => {
    expect(signalsOf(view, {})).toEqual({ 'lamp.r': '- 멈춤 out', 'lamp.gnd': '- 멈춤 in' });
  });

  it.each(VIEWS)('%s 보기: 전원을 켜면 두 선에 흐르고 5 V, GND 꼬리표가 붙어요', (view) => {
    expect(signalsOf(view, { power: true })).toEqual({ 'lamp.r': '5 V 흐름 out', 'lamp.gnd': 'GND 흐름 in' });
  });

  it.each(VIEWS)('%s 보기: GND 선을 빼면 5 V만 남고 흐르지 않아요', (view) => {
    expect(signalsOf(view, { power: true, cut: 'gnd' })).toEqual({ 'lamp.r': '5 V 멈춤 out', 'lamp.gnd': '- 멈춤 in' });
  });

  it.each(VIEWS)('%s 보기: 5V 선을 빼면 GND만 남고 흐르지 않아요', (view) => {
    expect(signalsOf(view, { power: true, cut: 'vcc' })).toEqual({ 'lamp.r': '- 멈춤 out', 'lamp.gnd': 'GND 멈춤 in' });
  });

  it.each(VIEWS)('%s 보기: 선을 뺀 채 전원을 끄면 모두 사라져요', (view) => {
    expect(signalsOf(view, { power: false, cut: 'gnd' })).toEqual({ 'lamp.r': '- 멈춤 out', 'lamp.gnd': '- 멈춤 in' });
  });

  it.each(VIEWS)('%s 보기: 구슬은 5V 선에서 곡선을 따라(보드 → 부품), GND 선에서 거슬러(부품 → 보드) 가요. 끄면 멈춰요', (view) => {
    const runtime = createRuntime(circuit, view, {});
    runtime.setValues({ ...defaults(circuit), power: true });
    const [vcc, gnd] = runtime.signals();
    expect([beadHeading(vcc, true), beadHeading(gnd, true)]).toEqual([1, -1]);
    expect([beadHeading(vcc, false), beadHeading(gnd, false)]).toEqual([0, 0]);
    runtime.setValues({ ...defaults(circuit), power: true, cut: 'gnd' });
    expect(runtime.signals().map((s) => beadHeading(s, true))).toEqual([0, 0]);
  });
});

describe('blink: 실행 중에 13번 핀을 따라요', () => {
  const SAMPLE_MS = 10;
  function sampleSignals(values: Values, untilMs: number) {
    const runtime = createRuntime(blink, 'breadboard', {});
    runtime.setValues({ ...defaults(blink), ...values });
    const before = brief(runtime.signals());
    const rec = recordIO();
    runtime.start(rec.io);
    const at: Record<number, Record<string, string>> = {};
    for (let t = 0; t <= untilMs; t += SAMPLE_MS) {
      runtime.update(t, t ? SAMPLE_MS : 0);
      at[t] = brief(runtime.signals());
    }
    runtime.stop();
    return { before, at, after: brief(runtime.signals()), rec };
  }

  it('실행하기 전(업로드 중 포함)과 멈춘 뒤에는 꼬리표도 흐름도 없어요', () => {
    const { before, after } = sampleSignals({}, 100);
    const none = { 'led.led': '- 멈춤 out', 'led.gnd': '- 멈춤 in' };
    expect(before).toEqual(none);
    expect(after).toEqual(none);
  });

  it('HIGH인 동안 두 선에 흐르고, LOW인 동안에는 꼬리표만 있어요', () => {
    const { at } = sampleSignals({ onMs: 200, offMs: 800 }, 1200);
    const high = { 'led.led': 'HIGH 흐름 out', 'led.gnd': 'GND 흐름 in' };
    const low = { 'led.led': 'LOW 멈춤 out', 'led.gnd': 'GND 멈춤 in' };
    expect(at[0]).toEqual(high);
    expect(at[190]).toEqual(high);
    expect(at[200]).toEqual(low);
    expect(at[990]).toEqual(low);
    expect(at[1000]).toEqual(high);
  });

  it('꼬리표는 핀 표시에 보내는 13번 핀과 같은 때에 바뀌어요', () => {
    const { at, rec } = sampleSignals({ onMs: 50, offMs: 50 }, 400);
    const tags = Object.values(at)
      .map((signals) => signals['led.led'].split(' ')[0])
      .filter((tag, i, all) => i === 0 || all[i - 1] !== tag);
    expect(tags).toEqual(rec.pins.map((pin) => (pin.level ? 'HIGH' : 'LOW')).filter((tag, i, all) => i === 0 || all[i - 1] !== tag));
    expect(tags.length).toBeGreaterThan(6);
  });
});

describe('지금 있는 회로 수업', () => {
  const circuits = lessons.filter(isCircuitLesson) as CircuitLesson[];
  const cases = circuits.flatMap((lesson) => viewsOf(lesson).map((view) => [lesson.id, view, lesson] as const));

  it('회로 수업이 있어요', () => {
    expect(cases.length).toBeGreaterThanOrEqual(4);
  });

  it.each(cases)('%s의 %s 보기: 보드가 일하면 모든 점퍼선에 꼬리표가 붙고, 방향이 보드 쪽 연결점과 맞아요', (_, view, lesson) => {
    const runtime = createRuntime(lesson, view, {});
    const valuesWithPowerOn = Object.fromEntries(lesson.params.map((p) => [p.key, p.key === 'power' ? true : p.value]));
    runtime.setValues(valuesWithPowerOn);
    if (lesson.code !== undefined) {
      runtime.start(recordIO().io);
      runtime.update(0, 0);
    }
    const signals = runtime.signals();
    expect(signals.map((s) => s.lead)).toEqual(runtime.plan.wires.map((wire) => wire.lead));
    for (const [i, signal] of signals.entries()) {
      const { net } = runtime.plan.wires[i];
      expect(signal.tag, signal.lead).not.toBeNull();
      expect(signal.direction).toBe(net === 'GND' ? 'in' : 'out');
      if (net === '5V') expect(signal.tag).toBe('5 V');
      else if (net === 'GND') expect(signal.tag).toBe('GND');
      else expect(['HIGH', 'LOW']).toContain(signal.tag);
    }
  });
});
