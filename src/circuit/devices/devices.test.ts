import { describe, expect, it } from 'vitest';
import layout from '@/scene/uno-layout.json';
import { checkBreadboard } from '../netlist';
import { planWiring } from '../plan';
import type { DeviceEnv } from '../types';
import { lampLegs, perceived, railGround, railLamp } from './lamp';
import { led } from './led';
import { trafficLight } from './traffic';

function env() {
  const pins: string[] = [];
  const device: DeviceEnv = { view: 'module', pin: (name, level, mode) => pins.push(`${name}=${level} ${mode}`), now: () => 0, frame: () => 0, tone() {} };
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

describe('밝기 조절 (analogWrite)', () => {
  it('PWM 핀: 0~255의 값이 켜져 있는 시간의 비율이 되고, 핀 방식은 pwm이에요', () => {
    const { pins, device } = env();
    const { handle } = trafficLight({ r: 'D11' }).create(device);
    handle.r.pwm(100);
    expect(handle.r.level).toBeCloseTo(100 / 255);
    handle.r.pwm(255);
    expect(handle.r.level).toBe(1);
    handle.r.pwm(0);
    expect(handle.r.level).toBe(0);
    expect(pins).toEqual([`D11=${100 / 255} pwm`, 'D11=1 pwm', 'D11=0 pwm']);
  });

  it('값은 정수로 맞추고 0~255로 잘라요', () => {
    const { handle } = trafficLight({ r: 'D11' }).create(env().device);
    handle.r.pwm(300);
    expect(handle.r.level).toBe(1);
    handle.r.pwm(-20);
    expect(handle.r.level).toBe(0);
    handle.r.pwm(99.6);
    expect(handle.r.level).toBeCloseTo(100 / 255);
  });

  it('PWM이 되지 않는 핀: 127까지는 꺼지고 128부터 켜져요 (Uno의 analogWrite)', () => {
    const { pins, device } = env();
    const { handle } = led({ pin: 'D13' }).create(device);
    handle.pwm(127);
    expect(handle.level).toBe(0);
    handle.pwm(128);
    expect(handle.level).toBe(1);
    handle.pwm(100);
    expect(pins).toEqual(['D13=0 digital', 'D13=1 digital', 'D13=0 digital']);
  });

  it('PWM이 되는 핀은 3, 5, 6, 9, 10, 11번이에요', () => {
    const modes = [...Array(14).keys()].map((n) => {
      const { pins, device } = env();
      led({ pin: `D${n}` }).create(device).handle.pwm(200);
      return pins[0].split(' ')[1];
    });
    expect(modes.flatMap((mode, n) => (mode === 'pwm' ? [n] : []))).toEqual([3, 5, 6, 9, 10, 11]);
  });

  it('전원에 이은 불빛은 밝기만 바뀌고 핀 상태는 알리지 않아요', () => {
    const { pins, device } = env();
    const { handle } = trafficLight({ r: '5V' }).create(device);
    handle.r.pwm(51);
    expect(handle.r.level).toBeCloseTo(0.2);
    expect(pins).toEqual([]);
  });

  it('digitalWrite로 돌아오면 다시 0 또는 1이에요', () => {
    const { pins, device } = env();
    const { handle } = trafficLight({ r: 'D11' }).create(device);
    handle.r.pwm(100);
    handle.r.set(true);
    expect(handle.r.level).toBe(1);
    expect(pins.at(-1)).toBe('D11=1 digital');
  });

  it('멈추면 꺼지고, 잇지 않은 불빛의 밝기를 정하려고 하면 오류예요', () => {
    const part = trafficLight({ r: 'D11' }).create(env().device);
    part.handle.r.pwm(200);
    part.reset();
    expect(part.handle.r.level).toBe(0);
    expect(() => part.handle.g.pwm(10)).toThrow('신호등의 G');
  });

  it('3D 부품에는 눈이 느끼는 밝기를 넘겨요: 0과 1은 그대로, 작은 값도 보여요', () => {
    expect(perceived(0)).toBe(0);
    expect(perceived(1)).toBe(1);
    expect(perceived(10 / 255)).toBeGreaterThan(0.2);
    expect(perceived(10 / 255)).toBeLessThan(perceived(100 / 255));
    expect(perceived(100 / 255)).toBeLessThan(perceived(255 / 255) - 0.2);
    expect(perceived(-1)).toBe(0);
    expect(perceived(2)).toBe(1);
  });
});

describe('레일 배치의 자리', () => {
  it('자리마다 신호선은 c줄, LED는 e줄 두 칸, 저항은 b줄에서 GND 레일까지예요', () => {
    expect(railLamp(10, 0)).toEqual({
      feed: { col: 10, row: 'c' },
      led: [
        { col: 10, row: 'e' },
        { col: 11, row: 'e' },
      ],
      resistor: [
        { col: 11, row: 'b' },
        { col: 11, row: 'top-' },
      ],
    });
  });

  it('자리는 여섯 칸씩 떨어져 있고, GND 선은 첫 자리의 왼쪽 레일에 꽂아요', () => {
    // 레일의 구멍 묶음(5칸과 빈칸 하나)과 같은 간격이라, 첫 자리가 맞으면 나머지 자리도 레일에 맞아요.
    expect([0, 1, 2].map((slot) => railLamp(10, slot).feed.col)).toEqual([10, 16, 22]);
    expect(railGround(10)).toEqual({ col: 9, row: 'top-' });
  });

  it('레일의 빈칸에 걸리는 자리는 오류예요', () => {
    // 레일은 여섯째 칸마다 구멍이 없어요: 5칸에서 시작하면 저항이 6칸 레일에, 7칸에서 시작하면 GND 선이 6칸 레일에 걸려요.
    expect(() => railLamp(5, 0)).toThrow('GND 레일의 6칸');
    expect(() => railGround(7)).toThrow('GND 레일의 6칸');
    expect(() => railLamp(10, 2)).not.toThrow();
  });

  it('부품 이름에 불빛의 이름을 붙여요', () => {
    expect(lampLegs(railLamp(10, 2), '빨간').map((leg) => leg.part)).toEqual(['빨간 LED', '빨간 LED의 220Ω 저항']);
    expect(lampLegs(railLamp(10, 0)).map((leg) => leg.part)).toEqual(['LED', '220Ω 저항']);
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

  it('불빛을 디지털 핀과 전원에 섞어 잇거나, 전원에 둘 이상 이으면 오류예요', () => {
    expect(() => trafficLight({ r: 'D11', y: '5V' })).toThrow('하나만 전원에');
    expect(() => trafficLight({ r: '5V', y: '5V' })).toThrow('하나만 전원에');
  });
});

describe('trafficLight: 브레드보드의 공통 GND 레일', () => {
  const three = trafficLight({ r: 'D11', y: 'D12', g: 'D13' });
  const pins: Record<string, number[]> = layout.pins;

  it('세 불빛: 신호선 3개와 GND 선 하나로 이어요', () => {
    const plan = planWiring({ lamp: three }, 'breadboard');
    expect(plan.wires.map((w) => [w.lead, w.pin, w.colorName, w.to])).toEqual([
      ['lamp.r', 'D11', '주황', '빨간 LED 긴 다리 (+)'],
      ['lamp.y', 'D12', '노랑', '노란 LED 긴 다리 (+)'],
      ['lamp.g', 'D13', '초록', '초록 LED 긴 다리 (+)'],
      ['lamp.gnd', 'GND.1', '검정', 'GND 레일 (−)'],
    ]);
    // 왼쪽부터 초록, 노랑, 빨강이고 GND 선은 그 왼쪽의 레일에 꽂아요.
    expect(plan.wires.map((w) => w.hole)).toEqual([
      { col: 22, row: 'c' },
      { col: 16, row: 'c' },
      { col: 10, row: 'c' },
      { col: 9, row: 'top-' },
    ]);
    expect(plan.intro).toContain('LED 3개와 220Ω 저항 3개');
  });

  it('세 불빛: LED 3개와 저항 3개를 꽂고, 저항의 한쪽 다리는 모두 GND 레일이에요', () => {
    const { legs } = three.footprint('breadboard');
    expect(legs.map((leg) => leg.part)).toEqual([
      '빨간 LED',
      '빨간 LED의 220Ω 저항',
      '노란 LED',
      '노란 LED의 220Ω 저항',
      '초록 LED',
      '초록 LED의 220Ω 저항',
    ]);
    const resistors = legs.filter((leg) => leg.part.endsWith('저항'));
    expect(resistors.map((leg) => leg.holes[1].row)).toEqual(['top-', 'top-', 'top-']);
    expect(checkBreadboard({ lamp: three })).toEqual([]);
  });

  it('불빛이 하나나 둘이어도 올바른 회로이고, 점퍼선은 불빛 수 + 1개예요', () => {
    const cases = [{ r: 'D11' }, { g: 'D13' }, { r: 'D11', y: 'D12' }, { y: 'D12', g: 'D13' }] as const;
    for (const wired of cases) {
      const spec = trafficLight(wired);
      expect(checkBreadboard({ lamp: spec }), JSON.stringify(wired)).toEqual([]);
      expect(planWiring({ lamp: spec }, 'breadboard').wires).toHaveLength(Object.keys(wired).length + 1);
    }
  });

  it('불빛 하나: 안내 글과 GND 줄이 레일을 말해요', () => {
    const plan = planWiring({ lamp: trafficLight({ r: 'D11' }) }, 'breadboard');
    expect(plan.intro).toContain('빨간 LED와 220Ω 저항');
    expect(plan.wires.map((w) => [w.pin, w.to])).toEqual([
      ['D11', '빨간 LED 긴 다리 (+)'],
      ['GND.1', 'GND 레일 (−)'],
    ]);
  });

  it('다른 불빛을 더해도 이미 꽂은 불빛과 GND 선은 같은 구멍에 있어요', () => {
    const one = trafficLight({ r: 'D11' }).footprint('breadboard');
    const all = three.footprint('breadboard');
    const lead = (footprint: typeof one, id: string) => footprint.leads.find((l) => l.id === id)?.hole;
    expect(lead(one, 'r')).toEqual(lead(all, 'r'));
    expect(lead(one, 'gnd')).toEqual(lead(all, 'gnd'));
    expect(one.legs).toEqual(all.legs.filter((leg) => leg.part.startsWith('빨간')));
  });

  it('두 보기에서 선의 이름과 보드 핀이 같아요', () => {
    const wires = (view: 'module' | 'breadboard') => planWiring({ lamp: three }, view).wires.map((w) => [w.lead, w.pin]);
    expect(wires('breadboard')).toEqual(wires('module'));
  });

  it('점퍼선이 서로 가로지르지 않아요: 보드 핀의 왼쪽-오른쪽 순서와 구멍의 순서가 같아요', () => {
    const { wires } = planWiring({ lamp: three }, 'breadboard');
    const byPin = [...wires].sort((a, b) => pins[a.pin][0] - pins[b.pin][0]).map((w) => w.lead);
    const byHole = [...wires].sort((a, b) => a.hole!.col - b.hole!.col).map((w) => w.lead);
    expect(byPin).toEqual(['lamp.gnd', 'lamp.g', 'lamp.y', 'lamp.r']);
    expect(byHole).toEqual(byPin);
  });

  it('시작하는 칸을 옮겨도 올바른 회로이고, 레일의 빈칸에 걸리면 오류예요', () => {
    expect(checkBreadboard({ lamp: trafficLight({ r: 'D11', y: 'D12', g: 'D13' }, { at: 2 }) })).toEqual([]);
    expect(() => trafficLight({ r: 'D11', y: 'D12', g: 'D13' }, { at: 5 })).toThrow(/GND 레일의 \d+칸에는 구멍이 없어요/);
  });
});
