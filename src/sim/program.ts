import type { Behaviour } from '../circuit/types';
import type { SimIO, Values } from '../lessons/types';
import type { SimClock } from './clock';

export interface Arduino {
  readonly values: Values;
  line(snippet: string, nth?: number): void;
  delay(ms: number, snippet?: string, nth?: number): Generator<number, void, void>;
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

const LINE_MS = 120;
const LOOP_MS = 1;
const MAX_STEPS = 5000;

export function createProgram(host: Host, def: ProgramDef): Behaviour {
  const { clock } = host;
  let io: SimIO | null = null;
  let wake = 0;
  let inSetup = true;
  let steps: Steps | null = null;
  let passStart = 0;
  let pending: Shown[] = [];
  let shows: (Shown & { at: number })[] = [];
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

  function finishPass(): void {
    if (inSetup) {
      inSetup = false;
      return;
    }
    if (clock.now > passStart) return;
    wake = clock.now + LOOP_MS;
    const last = pending.at(-1);
    pending = [];
    if (last) show(last, clock.now);
  }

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
          wake = frame;
          break;
        }
        clock.now = wake;
        step();
      }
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
