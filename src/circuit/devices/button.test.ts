import { describe, expect, it } from 'vitest';
import layout from '@/scene/uno-layout.json';
import { checkBreadboard } from '../netlist';
import { planWiring } from '../plan';
import type { Values } from '@/lessons/types';
import type { DeviceEnv } from '../types';
import { button, MOST_BOUNCES } from './button';
import { trafficLight } from './traffic';

/** 시계를 손으로 돌리는 테스트용 통로 */
function env() {
  const pins: { name: string; level: number; mode: string }[] = [];
  const clock = { now: 0, frame: 0 };
  const device: DeviceEnv = {
    view: 'module',
    pin: (name, level, mode) => pins.push({ name, level, mode }),
    now: () => clock.now,
    frame: () => clock.frame,
    tone() {},
  };
  return { pins, clock, device };
}

/**
 * 버튼을 at(ms)에 누르거나 뗀 뒤, 1ms마다 span(ms) 동안 읽은 값이에요.
 * 기다리지 않는 loop()처럼 정수 시각에 읽어요.
 */
function trace(bounceMs: number | undefined, presses = 1, span = 30) {
  const { pins, clock, device } = env();
  const part = button({ s: 'D7' }).create(device);
  const values: Values = bounceMs === undefined ? {} : { bounceMs };
  part.setValues?.({ ...values, pressed: false });
  part.start?.();
  const runs: boolean[][] = [];
  let t = 0;
  for (let n = 0; n < presses * 2; n++) {
    clock.frame = t + 0.4; // 화면의 프레임은 코드의 시각과 어긋나 있어요.
    part.setValues?.({ ...values, pressed: n % 2 === 0 });
    const read: boolean[] = [];
    for (let i = 1; i <= span; i++) {
      clock.now = t + i;
      read.push(part.handle.read());
    }
    runs.push(read);
    t += span;
  }
  return { part, pins, runs };
}

/** 값이 바뀐 횟수 */
const changes = (read: boolean[], from: boolean) => read.filter((v, i) => v !== (i ? read[i - 1] : from)).length;

describe('버튼', () => {
  it('누르고 있으면 HIGH, 떼면 LOW예요', () => {
    const { runs, pins } = trace(0);
    expect(runs[0].every(Boolean)).toBe(true);
    expect(runs[1].some(Boolean)).toBe(false);
    expect(pins[0]).toEqual({ name: 'D7', level: 1, mode: 'digital' });
    expect(pins.at(-1)).toEqual({ name: 'D7', level: 0, mode: 'digital' });
  });

  it('손으로 누르고 있는지는 접점 튐과 상관없이 알 수 있어요', () => {
    const { device } = env();
    const part = button({ s: 'D7' }).create(device);
    part.setValues?.({ pressed: false, bounceMs: 8 });
    expect(part.handle.held).toBe(false);
    part.setValues?.({ pressed: true, bounceMs: 8 });
    expect(part.handle.held).toBe(true);
  });

  it('접점이 튀는 시간이 없으면(값이 없거나 0) 튀지 않아요', () => {
    for (const bounceMs of [undefined, 0, 1]) {
      const { runs } = trace(bounceMs, 20);
      runs.forEach((read, n) => expect(changes(read, n % 2 === 1)).toBe(1));
    }
  });

  it('접점이 튀면 정해진 시간 안에서 값이 오가다가 새 값에 머물러요', () => {
    const { runs } = trace(8, 40);
    let bounced = 0;
    runs.forEach((read, n) => {
      const pressing = n % 2 === 0;
      const count = changes(read, !pressing);
      // 한 번 튈 때마다 값이 두 번 더 바뀌어요.
      expect(count % 2).toBe(1);
      expect((count - 1) / 2).toBeLessThanOrEqual(pressing ? MOST_BOUNCES.press : MOST_BOUNCES.release);
      if (count > 1) bounced++;
      // 8ms가 지난 뒤로는 새 값이에요.
      expect(read.slice(9).every((v) => v === pressing)).toBe(true);
    });
    // 튀는 때도, 튀지 않는 때도 있어요.
    expect(bounced).toBeGreaterThan(10);
    expect(bounced).toBeLessThan(runs.length);
  });

  it('실행할 때마다 같은 순서로 튀어요', () => {
    const a = trace(8, 12).runs;
    const b = trace(8, 12).runs;
    expect(a).toEqual(b);

    // 멈췄다 다시 실행해도 처음부터 같은 순서예요.
    const { clock, device } = env();
    const part = button({ s: 'D7' }).create(device);
    const press = () => {
      part.setValues?.({ bounceMs: 8, pressed: false });
      part.start?.();
      clock.frame = 0.4;
      part.setValues?.({ bounceMs: 8, pressed: true });
      return Array.from({ length: 12 }, (_, i) => ((clock.now = i + 1), part.handle.read()));
    };
    const first = press();
    part.reset();
    expect(press()).toEqual(first);
  });
});

describe('버튼의 배선', () => {
  const pins = new Set(Object.keys(layout.pins));

  it('모듈 보기: 5V, 전원 쪽 GND, 신호선 하나예요', () => {
    const plan = planWiring({ button: button({ s: 'D7' }) }, 'module');
    expect(plan.wires.map((w) => [w.pin, w.to, w.colorName])).toEqual([
      ['5V', '버튼 VCC', '빨강'],
      ['GND.2', '버튼 GND', '검정'],
      ['D7', '버튼 S', '파랑'],
    ]);
    for (const wire of plan.wires) expect(pins).toContain(wire.pin);
  });

  it('브레드보드 보기: 5V는 아래쪽 절반에, 신호선은 위쪽 절반에, GND는 레일에 꽂아요', () => {
    const plan = planWiring({ button: button({ s: 'D7' }) }, 'breadboard');
    expect(plan.wires.map((w) => [w.pin, w.hole])).toEqual([
      ['5V', { col: 5, row: 'h' }],
      ['D7', { col: 7, row: 'd' }],
      ['GND.1', { col: 8, row: 'top-' }],
    ]);
    expect(checkBreadboard({ button: button({ s: 'D7' }) })).toEqual([]);
  });

  it('택트 스위치는 가운데 홈에 걸쳐 꽂고 대각선의 두 다리를 써요', () => {
    const [tact, resistor] = button({ s: 'D7' }, { at: 13 }).footprint('breadboard').legs;
    expect(tact.holes).toEqual([
      { col: 13, row: 'f' },
      { col: 15, row: 'e' },
    ]);
    expect(tact.spare).toEqual([
      { col: 13, row: 'e' },
      { col: 15, row: 'f' },
    ]);
    expect(resistor.holes).toEqual([
      { col: 15, row: 'b' },
      { col: 15, row: 'top-' },
    ]);
  });

  it('LED와 함께 쓰면 GND 레일을 함께 써서 GND 선은 하나예요', () => {
    const circuit = { lamp: trafficLight({ r: 'D11' }), button: button({ s: 'D7' }, { ground: 'rail' }) };
    expect(checkBreadboard(circuit)).toEqual([]);
    const board = planWiring(circuit, 'breadboard').wires;
    expect(board.map((w) => w.pin)).toEqual(['D11', 'GND.1', '5V', 'D7']);
    // 모듈 보기에서는 모듈마다 GND 선이 있어요.
    expect(planWiring(circuit, 'module').wires.map((w) => w.pin)).toEqual(['D11', 'GND.1', '5V', 'GND.2', 'D7']);
  });

  it('GND 레일을 함께 쓰는데 레일을 GND에 이은 장치가 없으면 회로 검사에 걸리지 않아요 (그래서 수업 테스트가 GND 선을 확인해요)', () => {
    // 레일에는 저항 다리 하나뿐이라 뜬 다리예요.
    expect(checkBreadboard({ button: button({ s: 'D7' }, { ground: 'rail' }) }).map((i) => i.kind)).toEqual(['floating']);
  });

  it('레일의 빈칸에 걸리는 자리는 오류예요', () => {
    expect(() => button({ s: 'D7' }, { at: 4 })).toThrow(/레일/);
    expect(() => button({ s: 'D7' }, { at: 3 })).toThrow(/레일/);
    // 레일을 함께 쓸 때는 GND 선의 자리를 따지지 않아요.
    expect(() => button({ s: 'D7' }, { at: 3, ground: 'rail' })).not.toThrow();
  });
});
