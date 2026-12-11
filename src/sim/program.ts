import type { Behaviour } from '../circuit/types';
import type { SimIO, Values } from '../lessons/types';
import type { SimClock } from './clock';

/** 스케치를 옮겨 쓸 때 쓰는 아두이노 함수들 */
export interface Arduino {
  /** 지금 실험 값. 실행 중에 바뀌면 다음에 읽을 때부터 새 값이에요. */
  readonly values: Values;
  /** 지금 실행하는 코드 줄을 알려요: snippet이 들어 있는 nth번째 줄 (0부터). */
  line(snippet: string, nth?: number): void;
  /** delay(ms). `yield* a.delay(...)`로 써요. snippet을 주면 기다리는 동안 그 줄을 강조해요. */
  delay(ms: number, snippet?: string, nth?: number): Generator<number, void, void>;
  /** 실행 기록에 한 줄 남겨요. 핀이 바뀐 것을 알릴 때 써요. */
  log(text: string): void;
}

type Steps = Generator<number, void, void>;

export interface ProgramDef {
  setup?(a: Arduino): Steps | void;
  loop(a: Arduino): Steps | void;
}

interface Host {
  readonly values: Values;
  readonly clock: SimClock;
}

interface Shown {
  snippet: string;
  nth: number;
}

/** 줄 하나를 보여 주는 가장 긴 시간(ms). 그 뒤에는 delay 줄로 넘어가요. */
const LINE_MS = 120;
/** 기다리지 않고 끝난 loop() 한 바퀴가 쓴 것으로 치는 시간(ms) */
const LOOP_MS = 1;
/** 한 프레임에 실행하는 코드 토막의 최대 수. 기다리지 않는 반복이 화면을 멈추지 않게 해요. */
const MAX_STEPS = 5000;

/**
 * 스케치를 제너레이터로 옮겨 쓴 것을 수업의 동작으로 만들어요.
 * 코드는 가상 시간 위에서 적힌 순서대로 실행되고, `yield`한 만큼 기다려요.
 *
 *   *loop(a) {
 *     a.line('digitalWrite(LED_BUILTIN, HIGH)'); led.set(true);
 *     yield* a.delay(1000, 'delay(', 0);
 *   }
 *
 * delay() 없이 끝난 loop()는 한 바퀴를 1ms로 쳐요. 실행 줄은 그 바퀴의 마지막 줄에 머물러요.
 */
export function createProgram(host: Host, def: ProgramDef): Behaviour {
  const { clock } = host;
  let io: SimIO | null = null;
  let wake = 0; // 코드가 다시 실행되는 시각
  let inSetup = true;
  let steps: Steps | null = null;
  let passStart = 0; // 지금 loop() 한 바퀴가 시작한 시각
  let pending: Shown[] = []; // 실행했지만 아직 보여 주지 않은 줄
  let shows: (Shown & { at: number })[] = []; // 보여 줄 줄과 그 시각. 시각 순서예요.

  /** at 시각에 줄을 보여 주기로 해요. */
  function show(line: Shown, at: number): void {
    let i = shows.length;
    while (i > 0 && shows[i - 1].at > at) i--;
    shows.splice(i, 0, { ...line, at });
  }

  const api: Arduino = {
    get values() {
      return host.values;
    },
    line(snippet, nth = 0) {
      pending.push({ snippet, nth });
    },
    *delay(ms, snippet, nth = 0) {
      const wait = Math.max(0, ms);
      // 방금 실행한 줄들을 차례로 잠깐씩 보여 주고, 남은 시간에는 delay 줄을 강조해요.
      const items = pending;
      pending = [];
      if (snippet) items.push({ snippet, nth });
      const slot = Math.min(LINE_MS, wait / Math.max(1, items.length));
      items.forEach((item, i) => show(item, clock.now + i * slot));
      yield wait;
    },
    log(text) {
      io?.log(text);
    },
  };

  /** setup() 또는 loop() 한 바퀴가 끝났어요. */
  function finishPass(): void {
    if (inSetup) {
      inSetup = false;
      return;
    }
    if (clock.now > passStart) return;
    // 한 번도 기다리지 않은 loop(): 시간을 조금 흘려보내고, 그 바퀴의 마지막 줄에 머물러요.
    wake = clock.now + LOOP_MS;
    const last = pending.at(-1);
    pending = [];
    if (last) show(last, clock.now);
  }

  /** 코드 한 토막을 실행해요: 다음 기다림까지, 또는 setup()/loop()가 끝날 때까지. */
  function step(): void {
    if (!steps) {
      passStart = clock.now;
      const made = inSetup ? def.setup?.(api) : def.loop(api);
      if (!made) return finishPass();
      steps = made;
    }
    const result = steps.next();
    if (result.done) {
      steps = null;
      finishPass();
    } else {
      wake = clock.now + Math.max(0, result.value);
    }
  }

  return {
    start(simIO) {
      io = simIO;
      clock.reset();
      wake = passStart = 0;
      inSetup = true;
      steps = null;
      pending = [];
      shows = [];
    },
    update(_now, dt) {
      if (!io) return;
      clock.frame += dt;
      const frame = clock.frame;
      for (let n = 0; wake <= frame; n++) {
        if (n >= MAX_STEPS) {
          wake = frame; // 이번 프레임은 여기까지. 다음 프레임에 이어서 해요.
          break;
        }
        clock.now = wake;
        step();
      }
      // 보여 줄 때가 된 줄 가운데 가장 나중 것을 강조해요.
      let shown: Shown | null = null;
      while (shows.length && shows[0].at <= frame) shown = shows.shift()!;
      if (shown) io.highlight(shown.snippet, shown.nth);
    },
    stop() {
      io = null;
      steps = null;
      pending = [];
      shows = [];
    },
  };
}
