import { describe, expect, it } from 'vitest';
import { createRuntime } from '@/circuit/runtime';
import { lessons } from '@/lessons';
import { defaults, isCircuitLesson, type Lesson, type SimIO, type Values } from '@/lessons/types';
import type { Stage } from '@/scene/stage';

const GAPS = [16.67, 33.33, 60, 100];
const DEPTH = 9;
const RESTART_PREFIX = 2;
const RESTART_DEPTH = 6;
const REFERENCE_MS = DEPTH * 100 + 400;
const T0 = 5000;
const EPSILON = 1e-6;

const KNOWN: Record<string, string> = {};

interface Subject {
  start(io: SimIO): void;
  update(now: number, dt: number): void;
  stop(): void;
}

function mount(lesson: Lesson, values: Values): Subject {
  if (isCircuitLesson(lesson)) {
    const runtime = createRuntime(lesson, lesson.views?.[0] ?? 'module', {});
    runtime.setValues(values);
    return runtime;
  }
  return lesson.mount({ stage: {} as Stage, values });
}

interface Happened {
  what: string;
  frame: number;
}

class Session {
  private now = T0;
  private frame = 0;
  private subject: Subject;
  happened: Happened[] = [];
  times = [0];

  constructor(lesson: Lesson, values: Values) {
    this.subject = mount(lesson, values);
  }

  private io: SimIO = {
    pin: (name, level) => this.happened.push({ what: `${name} → ${level ? 'HIGH' : 'LOW'}`, frame: this.frame }),
    log: (line) => this.happened.push({ what: `기록 "${line}"`, frame: this.frame }),
    highlight: () => {},
  };

  start(): void {
    this.frame = 0;
    this.happened = [];
    this.times = [0];
    this.subject.start(this.io);
  }

  step(gap: number): void {
    this.now += gap;
    this.frame += 1;
    this.times.push(this.times[this.frame - 1] + gap);
    this.subject.update(this.now, gap);
  }

  stop(): void {
    this.subject.stop();
  }
}

function reference(lesson: Lesson, values: Values): Happened[] {
  const session = new Session(lesson, values);
  session.start();
  for (let ms = 0; ms < REFERENCE_MS; ms++) session.step(1);
  return session.happened;
}

interface Broken {
  why: string;
  index: number;
}

function drift(ref: readonly Happened[], seen: readonly Happened[], times: readonly number[]): Broken | null {
  let lo = -1 - EPSILON;
  let hi = (times[1] ?? 0) + EPSILON;
  for (let k = 0; k < seen.length; k++) {
    const expected = ref[k];
    const got = seen[k];
    if (!expected) return { why: '기준 시간표에는 더 일어날 일이 없는데 일이 일어났어요.', index: k };
    if (expected.what !== got.what) return { why: `일의 순서가 달라요. 기준은 ${expected.what}예요.`, index: k };
    if ((expected.frame === 0) !== (got.frame === 0)) return { why: '시작할 때 일어나는 일과 프레임에서 일어나는 일이 뒤바뀌었어요.', index: k };
    if (got.frame === 0) continue;
    if (got.frame > 1) lo = Math.max(lo, times[got.frame - 1] - expected.frame);
    if (expected.frame > 1) hi = Math.min(hi, times[got.frame] - expected.frame + 1);
    if (lo >= hi) return { why: '실행을 시작한 때를 0ms로 두고는 이 일의 때를 설명할 수 없어요.', index: k };
  }
  const next = ref[seen.length];
  if (next && Math.max(lo, times[times.length - 1] - next.frame) >= hi) {
    return { why: `${next.what}가 일어났어야 하는데 아직 일어나지 않았어요.`, index: seen.length };
  }
  return null;
}

interface Finding {
  values: Values;
  before: number[];
  gaps: number[];
  seen: Happened[];
  times: number[];
  broken: Broken;
}

function eachSequence(length: number, visit: (gaps: number[]) => boolean): boolean {
  const pick = new Array<number>(length).fill(0);
  for (;;) {
    if (visit(pick.map((i) => GAPS[i]))) return true;
    let at = length - 1;
    while (at >= 0 && pick[at] === GAPS.length - 1) pick[at--] = 0;
    if (at < 0) return false;
    pick[at] += 1;
  }
}

let runs = 0;

function explore(lesson: Lesson, values: Values): Finding | null {
  const ref = reference(lesson, values);
  let finding: Finding | null = null;

  const check = (before: number[], gaps: number[]): boolean => {
    runs += 1;
    const session = new Session(lesson, values);
    session.start();
    if (before.length) {
      for (const gap of before) session.step(gap);
      session.stop();
      session.start();
    }
    for (const gap of gaps) session.step(gap);
    const broken = drift(ref, session.happened, session.times);
    if (broken) finding = { values, before, gaps, seen: session.happened, times: session.times, broken };
    return broken !== null;
  };

  for (let length = 1; length <= DEPTH; length++) {
    if (eachSequence(length, (gaps) => check([], gaps))) return finding;
  }
  for (let prefix = 1; prefix <= RESTART_PREFIX; prefix++) {
    for (let length = 1; length <= RESTART_DEPTH; length++) {
      if (eachSequence(prefix, (before) => eachSequence(length, (gaps) => check(before, gaps)))) return finding;
    }
  }
  return null;
}

function valueSets(lesson: Lesson): Values[] {
  let sets: Values[] = [defaults(lesson)];
  for (const param of lesson.params) {
    if (param.type !== 'range') continue;
    sets = sets.flatMap((values) => [param.min, param.min + param.step].map((value) => ({ ...values, [param.key]: value })));
  }
  return sets;
}

const ms = (value: number) => `${Math.round(value * 100) / 100}ms`;

function story(lesson: Lesson, finding: Finding): string {
  const ref = reference(lesson, finding.values);
  const ranged = Object.fromEntries(lesson.params.filter((p) => p.type === 'range').map((p) => [p.key, finding.values[p.key]]));
  const lines = [`${lesson.id} ${JSON.stringify(ranged)}`];
  if (finding.before.length) lines.push(`  먼저 프레임 간격 [${finding.before.join(', ')}]ms로 실행하다 멈추고, 다시 실행했어요.`);
  lines.push(`  프레임 간격 [${finding.gaps.join(', ')}]ms로 실행했어요. 프레임의 시각은 ${finding.times.slice(1).map(ms).join(', ')}예요.`);
  const firstSeen = finding.seen.find((event) => event.frame > 0);
  const firstRef = ref.find((event) => event.frame > 0);
  const since = (frame: number) => finding.times[frame] - (firstSeen ? finding.times[firstSeen.frame] : 0);
  const should = (event: Happened | undefined) => (event && firstRef ? event.frame - firstRef.frame : NaN);
  finding.seen.forEach((event, k) => {
    if (event.frame === 0) return lines.push(`  · ${event.what}: 시작할 때`);
    const mark = k === finding.broken.index ? '  ← 여기서 어겨요' : '';
    lines.push(`  · ${event.what}: ${event.frame}번째 프레임(첫 변화 뒤 ${ms(since(event.frame))}). 스케치의 시간표로는 첫 변화 뒤 ${ms(should(ref[k]))}${mark}`);
  });
  lines.push(`  ${finding.broken.why}`);
  if (finding.broken.index === finding.seen.length) {
    const last = finding.times.length - 1;
    lines.push(`  스케치의 시간표로는 첫 변화 뒤 ${ms(should(ref[finding.seen.length]))}에 일어나요. ${last}번째 프레임은 첫 변화 뒤 ${ms(since(last))}인데 그대로예요.`);
  }
  return lines.join('\n');
}

describe('스케치의 시간은 프레임을 어떻게 나누든 같아요', () => {
  const sketches = lessons.filter((lesson) => lesson.code !== undefined);

  it('스케치가 있는 수업을 찾았어요', () => {
    expect(sketches.length).toBeGreaterThan(0);
  });

  for (const lesson of sketches) {
    it(`${lesson.id}: 핀이 바뀌는 때가 밀리지 않아요`, () => {
      const before = runs;
      const findings = valueSets(lesson)
        .map((values) => explore(lesson, values))
        .filter((finding) => finding !== null);
      const stories = findings.map((finding) => story(lesson, finding)).join('\n\n');
      console.log(`${lesson.id}: 값 ${valueSets(lesson).length}벌, 실행 ${(runs - before).toLocaleString('en-US')}번${findings.length ? '' : ', 어긴 경우 없음'}`);

      if (KNOWN[lesson.id]) {
        console.log(`알려진 발견 (${KNOWN[lesson.id]})\n${stories}`);
        expect(findings.length, `${lesson.id}는 이제 속성을 지켜요. timing.check.ts의 KNOWN과 SKILL.md의 "알려진 발견"에서 지우세요.`).toBeGreaterThan(0);
      } else {
        expect(stories, `${lesson.id}가 속성을 어겨요.\n${stories}\n`).toBe('');
      }
    });
  }
});
