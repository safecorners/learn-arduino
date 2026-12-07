import { describe, expect, it } from 'vitest';
import { checkBreadboard } from '../netlist';
import { planWiring } from '../plan';
import type { DeviceEnv } from '../types';
import { led } from './led';
import { trafficLight } from './traffic';

function env() {
  const pins: string[] = [];
  const device: DeviceEnv = { pin: (name, level, mode) => pins.push(`${name}=${level} ${mode}`) };
  return { pins, device };
}

describe('led', () => {
  const spec = led({ pin: 'D13' });

  it('브레드보드 보기: 핀 → LED → 220Ω 저항 → GND로 이어요', () => {
    const plan = planWiring({ led: spec }, 'breadboard');
    expect(plan.wires.map((w) => [w.lead, w.pin, w.colorName, w.to])).toEqual([
      ['led.led', 'D13', '주황', 'LED 긴 다리 (+)'],
      ['led.gnd', 'GND.1', '검정', '저항 → LED 짧은 다리 (−)'],
    ]);
    // 13번 핀은 보드 뒤쪽 줄에 있어서 브레드보드의 위쪽 절반에 꽂아요.
    expect(plan.wires.map((w) => w.hole)).toEqual([
      { col: 10, row: 'a' },
      { col: 15, row: 'a' },
    ]);
    expect(checkBreadboard({ led: spec })).toEqual([]);
  });

  it('모듈 보기에는 부품도 선도 없어요', () => {
    expect(planWiring({ led: spec }, 'module')).toEqual({ wires: [], intro: '' });
  });

  it('켜고 끌 때 핀 상태를 알려요', () => {
    const { pins, device } = env();
    const part = spec.create(device);
    part.handle.set(true);
    expect(part.handle.level).toBe(1);
    part.handle.set(false);
    expect(pins).toEqual(['D13=1 digital', 'D13=0 digital']);
  });

  it('멈추면 꺼져요', () => {
    const part = spec.create(env().device);
    part.handle.set(true);
    part.reset();
    expect(part.handle.level).toBe(0);
  });

  it('칸과 저항 위치를 바꿔도 올바른 회로예요', () => {
    for (const series of ['cathode', 'anode'] as const) {
      for (const pin of ['D13', '5V'] as const) {
        expect(checkBreadboard({ led: led({ pin, series, at: 3 }) })).toEqual([]);
      }
    }
  });
});

describe('trafficLight', () => {
  it('모듈 보기: 이은 불빛과 GND를 모듈의 머리핀에 꽂아요', () => {
    const plan = planWiring({ lamp: trafficLight({ r: 'D11', y: 'D12', g: 'D13' }) }, 'module');
    expect(plan.wires.map((w) => [w.lead, w.pin, w.colorName, w.to])).toEqual([
      ['lamp.r', 'D11', '주황', '신호등 R'],
      ['lamp.y', 'D12', '노랑', '신호등 Y'],
      ['lamp.g', 'D13', '초록', '신호등 G'],
      ['lamp.gnd', 'GND.1', '검정', '신호등 GND'],
    ]);
    expect(plan.wires.every((w) => w.hole === undefined)).toBe(true);
  });

  it('5V에 이으면 빨간 선으로 5V 핀에, GND는 전원 쪽 GND에 꽂아요', () => {
    const plan = planWiring({ lamp: trafficLight({ r: '5V' }) }, 'module');
    expect(plan.wires.map((w) => [w.pin, w.colorName])).toEqual([
      ['5V', '빨강'],
      ['GND.2', '검정'],
    ]);
  });

  it('브레드보드 보기: 5V → 220Ω 저항 → LED → GND', () => {
    const spec = trafficLight({ r: '5V' }, { series: 'anode', at: 5 });
    const plan = planWiring({ lamp: spec }, 'breadboard');
    expect(plan.wires.map((w) => [w.lead, w.pin, w.to])).toEqual([
      ['lamp.r', '5V', '저항 → LED 긴 다리 (+)'],
      ['lamp.gnd', 'GND.2', 'LED 짧은 다리 (−)'],
    ]);
    // 전원 핀은 보드 앞쪽 줄에 있어서 브레드보드의 아래쪽 절반에 꽂아요.
    expect(plan.wires.map((w) => w.hole)).toEqual([
      { col: 5, row: 'j' },
      { col: 10, row: 'j' },
    ]);
    expect(checkBreadboard({ lamp: spec })).toEqual([]);
  });

  it('두 보기에서 선의 이름과 보드 핀이 같아요', () => {
    const spec = trafficLight({ r: 'D11' });
    const pins = (view: 'module' | 'breadboard') => planWiring({ lamp: spec }, view).wires.map((w) => [w.lead, w.pin]);
    expect(pins('breadboard')).toEqual(pins('module'));
  });

  it('신호 핀에 이은 불빛만 핀 상태를 알려요', () => {
    const signal = env();
    trafficLight({ r: 'D11' }).create(signal.device).handle.r.set(true);
    expect(signal.pins).toEqual(['D11=1 digital']);

    const power = env();
    const lamp = trafficLight({ r: '5V' }).create(power.device);
    lamp.handle.r.set(true);
    expect(lamp.handle.r.level).toBe(1);
    expect(power.pins).toEqual([]);
  });

  it('잇지 않은 불빛을 켜려고 하면 오류예요', () => {
    const lamp = trafficLight({ r: 'D11' }).create(env().device);
    expect(() => lamp.handle.g.set(true)).toThrow('신호등의 G');
  });

  it('멈추면 모든 불빛이 꺼져요', () => {
    const lamp = trafficLight({ r: 'D11', g: 'D13' }).create(env().device);
    lamp.handle.r.set(true);
    lamp.handle.g.set(true);
    lamp.reset();
    expect([lamp.handle.r.level, lamp.handle.g.level]).toEqual([0, 0]);
  });

  it('이을 불빛이 없으면 오류예요', () => {
    expect(() => trafficLight({})).toThrow('이을 불빛이 없어요');
  });

  it('브레드보드 보기는 아직 불빛 하나만 꾸며요', () => {
    const spec = trafficLight({ r: 'D11', y: 'D12' });
    expect(() => spec.footprint('breadboard')).toThrow('불빛 하나만');
  });
});
