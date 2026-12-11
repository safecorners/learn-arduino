import { describe, expect, it } from 'vitest';
import type { SimIO, Values } from '../lessons/types';
import { SimClock } from './clock';
import { createProgram, type ProgramDef } from './program';

/** 테스트용 화면: 강조한 줄과 로그를 받아 적어요. */
function recorder() {
  const lines: string[] = [];
  const logs: string[] = [];
  const io: SimIO = {
    log: (text) => logs.push(text),
    highlight: (snippet, nth = 0) => lines.push(snippet === null ? '(없음)' : `${snippet}#${nth}`),
    pin: () => {},
  };
  return { io, lines, logs };
}

/** clock: 스케치 안에서 지금 시각을 적어 두려는 테스트가 넘겨요. */
function run(def: ProgramDef, values: Values = {}, clock = new SimClock()) {
  const host = { values, clock };
  const program = createProgram(host, def);
  const rec = recorder();
  program.start!(rec.io);
  /** ms만큼, 화면처럼 16ms씩 나눠 진행해요. */
  const advance = (ms: number, frame = 16) => {
    for (let left = ms; left > 0; left -= frame) program.update!(0, Math.min(frame, left));
  };
  return { host, program, advance, ...rec };
}

describe('createProgram', () => {
  it('delay만큼 기다린 뒤 다음 줄을 실행해요', () => {
    const at: number[] = [];
    const clock = new SimClock();
    const def: ProgramDef = {
      *loop(a) {
        at.push(clock.now);
        yield* a.delay(200);
        at.push(clock.now);
        yield* a.delay(800);
      },
    };
    const sim = run(def, {}, clock);
    sim.advance(2500);
    expect(at).toEqual([0, 200, 1000, 1200, 2000, 2200]);
  });

  it('프레임 길이가 달라도 같은 시각에 실행해요', () => {
    const at: number[] = [];
    const clock = new SimClock();
    const def: ProgramDef = {
      *loop(a) {
        at.push(clock.now);
        yield* a.delay(250);
      },
    };
    const sim = run(def, {}, clock);
    sim.advance(1000, 7);
    sim.advance(1000, 100);
    expect(at).toEqual([0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000]);
  });

  it('setup()은 한 번, loop()는 되풀이해요', () => {
    const calls: string[] = [];
    const sim = run({
      *setup() {
        calls.push('setup');
      },
      *loop(a) {
        calls.push('loop');
        yield* a.delay(100);
      },
    });
    sim.advance(250);
    expect(calls).toEqual(['setup', 'loop', 'loop', 'loop']);
  });

  it('기다리지 않는 loop()도 시간이 흘러요', () => {
    let passes = 0;
    let last = 0;
    const clock = new SimClock();
    const def: ProgramDef = {
      loop() {
        passes++;
        last = clock.now;
      },
    };
    const sim = run(def, {}, clock);
    sim.advance(160);
    // 한 바퀴에 1ms로 쳐요.
    expect(passes).toBeGreaterThan(150);
    expect(passes).toBeLessThanOrEqual(161);
    expect(last).toBeGreaterThanOrEqual(150);
  });

  it('delay(0)만 되풀이해도 멈추지 않아요', () => {
    let passes = 0;
    const sim = run({
      *loop(a) {
        passes++;
        yield* a.delay(0);
      },
    });
    sim.advance(32);
    expect(passes).toBeGreaterThan(0);
    expect(Number.isFinite(passes)).toBe(true);
  });

  it('실행 중에 바꾼 값은 다음에 읽을 때 쓰여요', () => {
    const at: number[] = [];
    const clock = new SimClock();
    const def: ProgramDef = {
      *loop(a) {
        at.push(clock.now);
        yield* a.delay(Number(a.values.wait));
      },
    };
    const sim = run(def, { wait: 100 }, clock);
    sim.advance(150);
    sim.host.values = { wait: 300 };
    sim.advance(700);
    // 100ms에 시작한 기다림까지는 옛 값, 그다음부터 새 값이에요.
    expect(at).toEqual([0, 100, 200, 500, 800]);
  });

  it('실행한 줄을 차례로 보여 준 뒤 delay 줄을 강조해요', () => {
    const sim = run({
      *setup(a) {
        a.line('pinMode(');
      },
      *loop(a) {
        a.line('digitalWrite(LED, HIGH)');
        yield* a.delay(1000, 'delay(', 0);
        a.line('digitalWrite(LED, LOW)');
        yield* a.delay(1000, 'delay(', 1);
      },
    });
    sim.advance(1500);
    expect(sim.lines).toEqual(['pinMode(#0', 'digitalWrite(LED, HIGH)#0', 'delay(#0', 'digitalWrite(LED, LOW)#0', 'delay(#1']);
  });

  it('짧은 delay에서는 줄을 보여 주는 시간도 줄어요', () => {
    const sim = run({
      *loop(a) {
        a.line('one');
        yield* a.delay(60, 'wait');
      },
    });
    // 60ms를 두 줄이 나눠 써요: 0ms에 one, 30ms에 wait
    sim.advance(16);
    expect(sim.lines).toEqual(['one#0']);
    sim.advance(32);
    expect(sim.lines).toEqual(['one#0', 'wait#0']);
  });

  it('기다리는 loop()는 바퀴마다 같은 줄을 다시 보여 줘요', () => {
    const sim = run({
      *loop(a) {
        a.line('one');
        yield* a.delay(1000, 'wait');
      },
    });
    sim.advance(2500);
    expect(sim.lines).toEqual(['one#0', 'wait#0', 'one#0', 'wait#0', 'one#0', 'wait#0']);
  });

  it('기다리지 않는 loop()의 실행 줄은 그 바퀴의 마지막 줄에 머물러요', () => {
    const sim = run({
      loop(a) {
        a.line('first');
        a.line('second');
      },
    });
    sim.advance(200);
    expect(new Set(sim.lines)).toEqual(new Set(['second#0']));
  });

  it('로그는 실행한 순서대로 남아요', () => {
    const clock = new SimClock();
    const def: ProgramDef = {
      *loop(a) {
        a.log(`t=${clock.now}`);
        yield* a.delay(100);
      },
    };
    const sim = run(def, {}, clock);
    sim.advance(250);
    expect(sim.logs).toEqual(['t=0', 't=100', 't=200']);
  });

  it('멈춘 뒤 다시 시작하면 처음부터 실행해요', () => {
    const at: number[] = [];
    const clock = new SimClock();
    const def: ProgramDef = {
      *setup() {
        at.push(-1 - clock.now);
      },
      *loop(a) {
        at.push(clock.now);
        yield* a.delay(100);
      },
    };
    const sim = run(def, {}, clock);
    sim.advance(150);
    sim.program.stop!();
    sim.advance(500); // 멈춘 동안에는 아무 일도 없어요.
    expect(at).toEqual([-1, 0, 100]);
    sim.program.start!(sim.io);
    sim.advance(50);
    expect(at).toEqual([-1, 0, 100, -1, 0]);
  });
});
