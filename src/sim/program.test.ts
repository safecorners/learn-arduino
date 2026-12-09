import { describe, expect, it } from 'vitest';
import type { SimIO, Values } from '../lessons/types';
import { SimClock } from './clock';
import { createProgram, type ProgramDef } from './program';

/** 테스트용 화면: 강조한 줄과 로그를 받아 적어요. */
function recorder() {
  const lines: string[] = [];
  const logs: string[] = [];
  const serial: string[] = [];
  const io: SimIO = {
    log: (text) => logs.push(text),
    serial: (text) => serial.push(text),
    highlight: (snippet, nth = 0) => lines.push(snippet === null ? '(없음)' : `${snippet}#${nth}`),
    pin: () => {},
  };
  return { io, lines, logs, serial };
}

function run(def: ProgramDef, values: Values = {}) {
  const host = { values, clock: new SimClock() };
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
    const sim = run({
      *loop(a) {
        at.push(a.millis());
        yield* a.delay(200);
        at.push(a.millis());
        yield* a.delay(800);
      },
    });
    sim.advance(2500);
    expect(at).toEqual([0, 200, 1000, 1200, 2000, 2200]);
  });

  it('프레임 길이가 달라도 같은 시각에 실행해요', () => {
    const at: number[] = [];
    const sim = run({
      *loop(a) {
        at.push(a.millis());
        yield* a.delay(250);
      },
    });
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
    const sim = run({
      loop(a) {
        passes++;
        last = a.millis();
      },
    });
    sim.advance(160);
    // 한 바퀴에 1ms로 쳐요.
    expect(passes).toBeGreaterThan(150);
    expect(passes).toBeLessThanOrEqual(161);
    expect(last).toBeGreaterThanOrEqual(150);
  });

  it('loopMs로 한 바퀴의 시간을 정해요', () => {
    let passes = 0;
    const sim = run({
      loopMs: 10,
      loop() {
        passes++;
      },
    });
    sim.advance(100);
    expect(passes).toBeGreaterThanOrEqual(10);
    expect(passes).toBeLessThanOrEqual(11);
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
    const sim = run(
      {
        *loop(a) {
          at.push(a.millis());
          yield* a.delay(Number(a.values.wait));
        },
      },
      { wait: 100 },
    );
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

  describe('기다리지 않는 loop()의 실행 줄', () => {
    /** 같은 줄을 잇달아 알린 것은 한 번으로 쳐요 (화면도 그렇게 해요). */
    const distinct = (lines: string[]) => lines.filter((line, i) => line !== lines[i - 1]);

    it('처음에는 setup()과 첫 바퀴의 줄을 차례로 보여 주고, 그 뒤로는 마지막 줄에 머물러요', () => {
      const sim = run({
        setup(a) {
          a.line('begin');
        },
        loop(a) {
          a.line('first');
          a.line('second');
        },
      });
      sim.advance(16);
      expect(distinct(sim.lines)).toEqual(['begin#0']);
      sim.advance(120);
      expect(distinct(sim.lines)).toEqual(['begin#0', 'first#0']);
      sim.advance(1000);
      expect(distinct(sim.lines)).toEqual(['begin#0', 'first#0', 'second#0']);
      expect(sim.lines.at(-1)).toBe('second#0');
    });

    it('평소와 다른 길로 간 바퀴는 평소에 지나지 않던 줄을 차례로 보여 주고 마지막 줄로 돌아가요', () => {
      let pressed = false;
      let passes = 0;
      const sim = run({
        loop(a) {
          passes++;
          a.line('read');
          if (pressed) {
            pressed = false;
            a.line('toggle');
            a.line('write');
          }
          a.line('remember');
        },
      });
      sim.advance(600);
      expect(sim.lines.at(-1)).toBe('remember#0');

      sim.lines.length = 0;
      passes = 0;
      pressed = true;
      sim.advance(16);
      expect(distinct(sim.lines)).toEqual(['toggle#0']);
      sim.advance(128);
      expect(distinct(sim.lines)).toEqual(['toggle#0', 'write#0']);
      sim.advance(256);
      expect(distinct(sim.lines)).toEqual(['toggle#0', 'write#0', 'remember#0']);
      // 줄을 보여 주는 동안에도 코드는 1ms마다 한 바퀴씩 돌았어요.
      expect(passes).toBeGreaterThanOrEqual(399);
    });

    it('같은 길이 이어지면 그 길이 새 평소가 돼요', () => {
      let mode = 'a';
      const sim = run({
        loop(a) {
          a.line('top');
          if (mode === 'a') a.line('a1');
          else {
            a.line('b1');
            a.line('b2');
          }
        },
      });
      sim.advance(600);
      expect(sim.lines.at(-1)).toBe('a1#0');

      sim.lines.length = 0;
      mode = 'b';
      sim.advance(600);
      // 새 길의 줄을 한 번 지난 뒤로는 그 길의 마지막 줄에 머물러요.
      expect(distinct(sim.lines)).toEqual(['b1#0', 'b2#0']);

      sim.lines.length = 0;
      mode = 'a';
      sim.advance(600);
      expect(distinct(sim.lines)).toEqual(['a1#0']);
    });

    it('보여 줄 줄이 3초 넘게 밀리면 새로 생긴 줄은 보여 주지 않아요', () => {
      let events = 0;
      let pass = 0;
      const sim = run({
        loop(a) {
          a.line('idle');
          // 한 바퀴 걸러 한 번씩, 다섯 줄짜리 사건이 100번 일어나요 (모두 보여 주려면 60초가 걸려요).
          if (pass++ % 2 === 1 && events < 100) {
            events++;
            for (let i = 1; i <= 5; i++) a.line(`event${i}`);
          }
        },
      });
      sim.advance(20_000);
      expect(events).toBe(100);
      const shown = sim.lines.filter((line, i) => line === 'event1#0' && sim.lines[i - 1] !== line).length;
      expect(shown).toBeGreaterThanOrEqual(5);
      expect(shown).toBeLessThanOrEqual(7);
      expect(sim.lines.at(-1)).toBe('idle#0');
    });

    it('기다리는 loop()의 실행 줄은 그대로예요', () => {
      const sim = run({
        *loop(a) {
          a.line('one');
          yield* a.delay(1000, 'wait');
        },
      });
      sim.advance(2500);
      expect(sim.lines).toEqual(['one#0', 'wait#0', 'one#0', 'wait#0', 'one#0', 'wait#0']);
    });
  });

  it('로그는 실행한 순서대로 남아요', () => {
    const sim = run({
      *loop(a) {
        a.log(`t=${a.millis()}`);
        yield* a.delay(100);
      },
    });
    sim.advance(250);
    expect(sim.logs).toEqual(['t=0', 't=100', 't=200']);
  });

  it('멈춘 뒤 다시 시작하면 처음부터 실행해요', () => {
    const at: number[] = [];
    const sim = run({
      *setup(a) {
        at.push(-1 - a.millis());
      },
      *loop(a) {
        at.push(a.millis());
        yield* a.delay(100);
      },
    });
    sim.advance(150);
    sim.program.stop!();
    sim.advance(500); // 멈춘 동안에는 아무 일도 없어요.
    expect(at).toEqual([-1, 0, 100]);
    sim.program.start!(sim.io);
    sim.advance(50);
    expect(at).toEqual([-1, 0, 100, -1, 0]);
  });

  describe('Serial', () => {
    it('print는 같은 줄에 이어지고 println에서 한 줄이 나가요', () => {
      const sim = run({
        setup(a) {
          a.serial.begin(115200);
        },
        *loop(a) {
          a.serial.print('light:');
          a.serial.println(690);
          yield* a.delay(500);
        },
      });
      sim.advance(600);
      expect(sim.serial).toEqual(['light:690', 'light:690']);
      expect(sim.logs).toEqual([]);
    });

    it('print를 여러 번 이어도 한 줄이에요', () => {
      const sim = run({
        setup(a) {
          a.serial.begin(9600);
          a.serial.print('light:');
          a.serial.print(200);
          a.serial.print('\tthreshold:');
          a.serial.println(500);
          a.serial.println();
        },
        *loop(a) {
          yield* a.delay(1000);
        },
      });
      sim.advance(10);
      expect(sim.serial).toEqual(['light:200\tthreshold:500', '']);
    });

    it('Serial.begin()을 부르지 않으면 아무것도 나가지 않아요', () => {
      const sim = run({
        *loop(a) {
          a.serial.print('light:');
          a.serial.println(1);
          yield* a.delay(100);
        },
      });
      sim.advance(250);
      expect(sim.serial).toEqual([]);
    });

    it('멈추면 줄이 끝나지 않은 글을 버려요', () => {
      const sim = run({
        setup(a) {
          a.serial.begin(115200);
        },
        *loop(a) {
          a.serial.print('반쪽');
          yield* a.delay(100);
          a.serial.println('끝');
          yield* a.delay(100);
        },
      });
      sim.advance(50);
      sim.program.stop!();
      sim.program.start!(sim.io);
      sim.advance(150);
      expect(sim.serial).toEqual(['반쪽끝']);
    });
  });
});
