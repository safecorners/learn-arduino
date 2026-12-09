import { describe, expect, it } from 'vitest';
import { checkBreadboard } from './netlist';
import { fakeDevice } from './testing';
import type { Lead, Leg } from './types';

const h = (col: number, row: string) => ({ col, row });
const wire = (id: string, net: Lead['net'], col: number, row: string): Lead => ({ id, net, to: '', note: '', hole: h(col, row) });

/** 13번 핀 → LED → 220Ω → GND */
const leads = [wire('led', 'D13', 10, 'a'), wire('gnd', 'GND', 15, 'a')];
const legs: Leg[] = [
  { part: 'LED', holes: [h(10, 'e'), h(11, 'e')] },
  { part: '저항', holes: [h(11, 'b'), h(15, 'b')] },
];
const kinds = (l: Lead[], g: Leg[]) => checkBreadboard({ part: fakeDevice(l, g) }).map((issue) => issue.kind);

describe('checkBreadboard', () => {
  it('올바른 회로에는 잘못이 없어요', () => {
    expect(checkBreadboard({ part: fakeDevice(leads, legs) })).toEqual([]);
  });

  it('없는 구멍에 꽂은 것을 찾아요', () => {
    expect(kinds([wire('led', 'D13', 31, 'a'), leads[1]], legs)).toContain('no-hole');
    // 전원 레일의 빈칸
    expect(kinds([leads[0], wire('gnd', 'GND', 6, 'top-')], legs)).toContain('no-hole');
  });

  it('구멍이 정해지지 않은 점퍼선을 찾아요', () => {
    expect(kinds([{ id: 'led', net: 'D13', to: '', note: '' }, leads[1]], legs)).toContain('no-hole');
  });

  it('한 구멍에 둘을 꽂은 것을 찾아요', () => {
    expect(kinds([wire('led', 'D13', 10, 'e'), leads[1]], legs)).toContain('taken');
  });

  it('부품의 두 다리를 같은 묶음에 꽂은 것을 찾아요', () => {
    const bad: Leg[] = [{ part: 'LED', holes: [h(10, 'e'), h(10, 'd')] }, legs[1]];
    expect(kinds(leads, bad)).toContain('shorted-part');
  });

  it('서로 다른 연결점의 선이 한 묶음에서 만나는 것(단락)을 찾아요', () => {
    expect(kinds([leads[0], wire('gnd', 'GND', 10, 'b')], legs)).toContain('mixed-nets');
    // 5V와 GND를 같은 전원 레일에 꽂아도 단락이에요.
    expect(kinds([wire('v', '5V', 1, 'top+'), wire('gnd', 'GND', 20, 'top+')], [])).toContain('mixed-nets');
  });

  it('어디에도 이어지지 않은 다리를 찾아요', () => {
    // 저항의 오른쪽 다리와 GND 선이 한 칸 어긋났어요.
    expect(kinds([leads[0], wire('gnd', 'GND', 16, 'a')], legs)).toContain('floating');
    // 가운데 홈을 건너면 이어지지 않아요.
    expect(kinds([wire('led', 'D13', 10, 'f'), leads[1]], legs)).toContain('floating');
  });

  it('쓰지 않는 다리는 혼자 꽂혀 있어도 잘못이 아니에요', () => {
    // 택트 스위치: 5V는 아래쪽 왼쪽 다리에, 7번 핀과 풀다운 저항은 위쪽 오른쪽 다리에
    const button: Leg[] = [
      { part: '택트 스위치', holes: [h(5, 'f'), h(7, 'e')], spare: [h(5, 'e'), h(7, 'f')] },
      { part: '10kΩ 저항', holes: [h(7, 'b'), h(7, 'top-')] },
    ];
    const wires = [wire('vcc', '5V', 5, 'h'), wire('s', 'D7', 7, 'd'), wire('gnd', 'GND', 8, 'top-')];
    expect(checkBreadboard({ button: fakeDevice(wires, button) })).toEqual([]);
    // spare로 알리지 않으면 뜬 다리예요.
    const all: Leg[] = [{ part: '택트 스위치', holes: [h(5, 'f'), h(7, 'e'), h(5, 'e'), h(7, 'f')] }, button[1]];
    expect(kinds(wires, all)).toEqual(['floating', 'floating']);
  });

  it('쓰지 않는 다리의 구멍에 다른 것을 꽂으면 겹친 구멍이에요', () => {
    const button: Leg[] = [{ part: '택트 스위치', holes: [h(5, 'f'), h(7, 'e')], spare: [h(5, 'e'), h(7, 'f')] }];
    const wires = [wire('vcc', '5V', 5, 'h'), wire('s', 'D7', 7, 'd')];
    expect(kinds(wires, button)).toEqual([]);
    expect(kinds([wires[0], wire('s', 'D7', 7, 'd'), wire('x', 'D7', 5, 'e')], button)).toContain('taken');
  });

  it('여러 장치를 함께 검사해요', () => {
    const issues = checkBreadboard({
      a: fakeDevice(leads, legs),
      b: fakeDevice([wire('s', 'D12', 10, 'c')]),
    });
    expect(issues.map((issue) => issue.kind)).toEqual(['mixed-nets']);
  });
});
