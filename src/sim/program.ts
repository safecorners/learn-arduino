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

interface CodeLine {
  snippet: string;
  nth: number;
}

const MAX_LINE_SHOWN_MS = 120;
const LOOP_MS = 1;
const MAX_STEPS = 5000;

export function createProgram(host: Host, def: ProgramDef): Behaviour {
  const { clock } = host;
  let io: SimIO | null = null;
  let wake = 0;
  let inSetup = true;
  let steps: Steps | null = null;
  let passStart = 0;
  let unscheduledLines: CodeLine[] = [];
  let scheduledLines: (CodeLine & { at: number })[] = [];

  function scheduleLine(line: CodeLine, at: number): void {
    let i = scheduledLines.length;
    while (i > 0 && scheduledLines[i - 1].at > at) i--;
    scheduledLines.splice(i, 0, { ...line, at });
  }

  const api: Arduino = {
    get values() {
      return host.values;
    },
    line(snippet, nth = 0) {
      unscheduledLines.push({ snippet, nth });
    },
    *delay(ms, snippet, nth = 0) {
      const wait = Math.max(0, ms);
      const lines = unscheduledLines;
      unscheduledLines = [];
      if (snippet) lines.push({ snippet, nth });
      const msPerLine = Math.min(MAX_LINE_SHOWN_MS, wait / Math.max(1, lines.length));
      lines.forEach((line, i) => scheduleLine(line, clock.now + i * msPerLine));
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
    const passTookTime = clock.now > passStart;
    if (passTookTime) return;
    wake = clock.now + LOOP_MS;
    const lastLine = unscheduledLines.at(-1);
    unscheduledLines = [];
    if (lastLine) scheduleLine(lastLine, clock.now);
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
      unscheduledLines = [];
      scheduledLines = [];
    },
    update(_now, dt) {
      if (!io) return;
      clock.frame += dt;
      const frameTime = clock.frame;
      for (let n = 0; wake <= frameTime; n++) {
        if (n >= MAX_STEPS) {
          wake = frameTime;
          break;
        }
        clock.now = wake;
        step();
      }
      let latestDue: CodeLine | null = null;
      while (scheduledLines.length && scheduledLines[0].at <= frameTime) latestDue = scheduledLines.shift()!;
      if (latestDue) io.highlight(latestDue.snippet, latestDue.nth);
    },
    stop() {
      io = null;
      steps = null;
      unscheduledLines = [];
      scheduledLines = [];
    },
  };
}
