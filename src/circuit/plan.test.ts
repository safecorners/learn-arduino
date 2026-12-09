import { describe, expect, it } from 'vitest';
import { planWiring, usesBreadboard } from './plan';
import { fakeDevice } from './testing';

const lead = (id: string, net: Parameters<typeof fakeDevice>[0][number]['net'], color?: 'yellow' | 'green') => ({
  id,
  net,
  color,
  to: id,
  note: '',
});

describe('planWiring', () => {
  it('디지털 핀을 쓰는 장치의 GND는 디지털 핀 줄의 GND.1에 꽂아요', () => {
    const plan = planWiring({ lamp: fakeDevice([lead('r', 'D11'), lead('gnd', 'GND')]) }, 'module');
    expect(plan.wires.map((w) => [w.lead, w.pin])).toEqual([
      ['lamp.r', 'D11'],
      ['lamp.gnd', 'GND.1'],
    ]);
  });

  it('전원 핀만 쓰는 장치의 GND는 전원 핀 줄의 GND.2에 꽂아요', () => {
    const plan = planWiring({ lamp: fakeDevice([lead('r', '5V'), lead('gnd', 'GND')]) }, 'module');
    expect(plan.wires.map((w) => w.pin)).toEqual(['5V', 'GND.2']);
  });

  it('장치가 정해 두면 디지털 핀을 써도 GND를 전원 핀 줄에서 먼저 받아요', () => {
    const leads = [lead('vcc', '5V'), lead('gnd', 'GND'), lead('s', 'D7')];
    const plan = planWiring({ button: fakeDevice(leads, [], { ground: 'power' }) }, 'module');
    expect(plan.wires.map((w) => w.pin)).toEqual(['5V', 'GND.2', 'D7']);
    // 정해 두지 않으면 디지털 핀 줄의 GND.1이에요.
    expect(planWiring({ button: fakeDevice(leads) }, 'module').wires.map((w) => w.pin)).toEqual(['5V', 'GND.1', 'D7']);
  });

  it('GND 핀이 이미 쓰였으면 다음 GND 핀을 써요', () => {
    const plan = planWiring(
      {
        a: fakeDevice([lead('s', 'D2'), lead('gnd', 'GND')]),
        b: fakeDevice([lead('s', 'D3'), lead('gnd', 'GND')]),
        c: fakeDevice([lead('s', 'A0'), lead('gnd', 'GND')]),
      },
      'module',
    );
    expect(plan.wires.filter((w) => w.lead.endsWith('.gnd')).map((w) => w.pin)).toEqual(['GND.1', 'GND.2', 'GND.3']);
  });

  it('GND 핀 세 개를 다 쓰면 오류예요', () => {
    const device = () => fakeDevice([lead('gnd', 'GND')]);
    expect(() => planWiring({ a: device(), b: device(), c: device(), d: device() }, 'module')).toThrow('GND 핀이 모자라요');
  });

  it('5V 선은 빨강, GND 선은 검정, 신호선은 장치가 정한 색(없으면 주황)이에요', () => {
    const plan = planWiring(
      { part: fakeDevice([lead('v', '5V', 'green'), lead('gnd', 'GND', 'green'), lead('y', 'D12', 'yellow'), lead('s', 'D11')]) },
      'module',
    );
    expect(plan.wires.map((w) => w.colorName)).toEqual(['빨강', '검정', '노랑', '주황']);
    expect(plan.wires[0].color).toBe('#d93b30');
    expect(plan.wires[1].color).toBe('#25272c');
  });

  it('같은 핀을 두 선이 쓰면 오류예요', () => {
    const circuit = { a: fakeDevice([lead('s', 'D11')]), b: fakeDevice([lead('s', 'D11')]) };
    expect(() => planWiring(circuit, 'module')).toThrow('D11 핀을 두 선(a.s, b.s)');
  });

  it('보드의 5V 핀은 하나라서 5V 선이 둘이면 오류예요', () => {
    const circuit = { a: fakeDevice([lead('v', '5V')]), b: fakeDevice([lead('v', '5V')]) };
    expect(() => planWiring(circuit, 'module')).toThrow('5V 핀을 두 선');
  });

  it('장치들의 안내 글을 이어 붙여요', () => {
    const a = { ...fakeDevice([]), footprint: () => ({ leads: [], legs: [], intro: '하나.' }) };
    const b = { ...fakeDevice([]), footprint: () => ({ leads: [], legs: [], intro: '' }) };
    const c = { ...fakeDevice([]), footprint: () => ({ leads: [], legs: [], intro: '둘.' }) };
    expect(planWiring({ a, b, c }, 'module').intro).toBe('하나. 둘.');
  });

  it('레일에서 나눠 받는 선은 보드 핀을 차지하지 않고 레일 이름으로 시작해요', () => {
    const rails = fakeDevice([
      { ...lead('vcc', '5V'), hole: { col: 2, row: 'bot+' } },
      { ...lead('gnd', 'GND'), hole: { col: 2, row: 'bot-' } },
    ]);
    const a = fakeDevice([
      { ...lead('vcc', '5V'), from: { col: 4, row: 'bot+' } },
      lead('s', 'D2'),
      { ...lead('gnd', 'GND'), from: { col: 4, row: 'bot-' } },
    ]);
    const b = fakeDevice([{ ...lead('vcc', '5V'), from: { col: 8, row: 'bot+' } }, lead('s', 'D6')]);
    const plan = planWiring({ rails, a, b }, 'module');
    expect(plan.wires.map((w) => [w.lead, w.source ?? w.pin])).toEqual([
      ['rails.vcc', '5V'],
      ['rails.gnd', 'GND.2'],
      ['a.vcc', '+ 레일'],
      ['a.s', 'D2'],
      ['a.gnd', '− 레일'],
      ['b.vcc', '+ 레일'],
      ['b.s', 'D6'],
    ]);
    // 5V 선의 색은 레일에서 시작해도 빨강이에요.
    expect(plan.wires.find((w) => w.lead === 'b.vcc')?.colorName).toBe(plan.wires[0].colorName);
    expect(usesBreadboard(plan)).toBe(true);
    expect(usesBreadboard(planWiring({ a: fakeDevice([lead('s', 'D2')]) }, 'module'))).toBe(false);
  });
});
