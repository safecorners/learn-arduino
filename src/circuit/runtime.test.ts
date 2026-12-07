import { describe, expect, it } from 'vitest';
import { circuitLesson, type Values } from '../lessons/types';
import { led } from './devices/led';
import { trafficLight } from './devices/traffic';
import { createRuntime, type RuntimeHooks } from './runtime';
import { recordIO } from './testing';

const base = { id: 't', title: '', summary: '', tips: [], params: [] };

function hooks() {
  const calls: string[] = [];
  const all: RuntimeHooks = {
    setValue: (key, value) => calls.push(`value ${key}=${value}`),
    wire: (lead, plugged) => calls.push(`wire ${lead}=${plugged}`),
    power: (on) => calls.push(`power=${on}`),
  };
  return { calls, all };
}

describe('createRuntime', () => {
  it('실험 값을 수업의 동작에 전해요: 처음 한 번, 그리고 바뀔 때마다', () => {
    const seen: [Values, string | undefined][] = [];
    const lesson = circuitLesson({
      ...base,
      circuit: { led: led({ pin: 'D13' }) },
      program: () => ({ setValues: (values, changed) => seen.push([values, changed]) }),
    });
    const runtime = createRuntime(lesson, 'breadboard', hooks().all);
    runtime.setValues({ a: 1 });
    runtime.setValues({ a: 2 }, 'a');
    expect(seen).toEqual([
      [{ a: 1 }, undefined],
      [{ a: 2 }, 'a'],
    ]);
  });

  it('ctx.values는 읽을 때마다 최신 값이에요', () => {
    let read = () => ({}) as Values;
    const lesson = circuitLesson({
      ...base,
      circuit: { led: led({ pin: 'D13' }) },
      program: (ctx) => {
        read = () => ctx.values;
        return {};
      },
    });
    const runtime = createRuntime(lesson, 'module', hooks().all);
    runtime.setValues({ a: 1 });
    runtime.setValues({ a: 2 });
    expect(read()).toEqual({ a: 2 });
  });

  it('핀 상태는 실행 중일 때만 화면에 나오고, 멈추면 장치가 처음 상태로 돌아가요', () => {
    const lesson = circuitLesson({
      ...base,
      circuit: { lamp: trafficLight({ r: 'D11' }) },
      program: ({ devices }) => ({
        setValues: () => devices.lamp.r.set(true),
        start: () => devices.lamp.r.set(true),
      }),
    });
    const runtime = createRuntime(lesson, 'module', hooks().all);
    const rec = recordIO();
    runtime.setValues({});
    expect(rec.pins).toEqual([]);

    runtime.start(rec.io);
    expect(rec.pins).toEqual([{ name: 'D11', level: 1, mode: 'digital' }]);
    const lamp = runtime.devices.lamp.handle as { r: { level: number } };
    expect(lamp.r.level).toBe(1);

    runtime.stop();
    expect(lamp.r.level).toBe(0);
    runtime.setValues({});
    expect(rec.pins).toHaveLength(1);
  });

  it('실행 중일 때만 update를 전해요', () => {
    let updates = 0;
    const lesson = circuitLesson({
      ...base,
      circuit: { led: led({ pin: 'D13' }) },
      program: () => ({ update: () => void updates++ }),
    });
    const runtime = createRuntime(lesson, 'module', hooks().all);
    runtime.update(0, 16);
    runtime.start(recordIO().io);
    runtime.update(16, 16);
    runtime.stop();
    runtime.update(32, 16);
    expect(updates).toBe(1);
  });

  it('전선을 빼고 꽂는 것과 보드 전원을 3D 장면에 알려요', () => {
    const { calls, all } = hooks();
    const lesson = circuitLesson({
      ...base,
      circuit: { lamp: trafficLight({ r: '5V' }) },
      program: ({ wire, board, setValue }) => ({
        setValues(values) {
          board.setPower(Boolean(values.power));
          wire('lamp.gnd').setPlugged(!values.cut);
          if (values.touch) setValue('power', true);
        },
      }),
    });
    const runtime = createRuntime(lesson, 'module', all);
    runtime.setValues({ power: true, cut: true, touch: true });
    expect(calls).toEqual(['power=true', 'wire lamp.gnd=false', 'value power=true']);
  });

  it('3D 장면이 없어도 (테스트) 동작해요', () => {
    const lesson = circuitLesson({
      ...base,
      circuit: { lamp: trafficLight({ r: '5V' }) },
      program: ({ wire, board }) => ({
        setValues() {
          board.setPower(true);
          wire('lamp.r').setPlugged(false);
        },
      }),
    });
    const runtime = createRuntime(lesson, 'breadboard', { setValue() {} });
    expect(() => runtime.setValues({})).not.toThrow();
  });

  it('회로에 없는 선을 찾으면 오류예요', () => {
    const lesson = circuitLesson({
      ...base,
      circuit: { lamp: trafficLight({ r: '5V' }) },
      program: ({ wire }) => ({ setValues: () => wire('lamp.y') }),
    });
    const runtime = createRuntime(lesson, 'module', hooks().all);
    expect(() => runtime.setValues({})).toThrow('lamp.y 선이 없어요');
  });

  it('이 보기의 점퍼선을 알려 줘요', () => {
    const lesson = circuitLesson({ ...base, circuit: { led: led({ pin: 'D13' }) }, program: () => ({}) });
    expect(createRuntime(lesson, 'module', hooks().all).plan.wires).toEqual([]);
    expect(createRuntime(lesson, 'breadboard', hooks().all).plan.wires.map((w) => w.pin)).toEqual(['D13', 'GND.1']);
  });
});
