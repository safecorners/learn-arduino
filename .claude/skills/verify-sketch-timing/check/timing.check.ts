/**
 * 스케치가 있는 모든 수업의 동작을, 정해 둔 범위의 모든 프레임 나누기로 돌려 봐요.
 * 확인하는 것: 핀이 바뀌고 실행 기록이 남는 때는 스케치가 정한 시각 뒤의 첫 프레임이에요.
 * 프레임이 느리거나 들쭉날쭉해도, 멈췄다 다시 실행해도 밀려 쌓이지 않아요.
 *
 * 모델을 따로 만들지 않고 src의 실제 코드를 돌려요. 쓰는 법과 범위는 ../SKILL.md에 있어요.
 */
import { describe, expect, it } from 'vitest';
import { createRuntime } from '@/circuit/runtime';
import { lessons } from '@/lessons';
import { defaults, isCircuitLesson, type Lesson, type SimIO, type Values } from '@/lessons/types';
import type { Stage } from '@/scene/stage';

// ───────────── 범위 ─────────────

/** 프레임 사이의 간격(ms). Stage.frame()이 dt를 100으로 자르므로 100까지만 봐요. 60fps, 30fps, 느린 기기, 가장 긴 프레임이에요. */
const GAPS = [16.67, 33.33, 60, 100];
/** 한 번 실행에서 보는 프레임 수. 이 길이까지의 모든 간격 나열(4^1 + … + 4^9 = 349,524가지)을 돌려요. */
const DEPTH = 9;
/** 다시 실행하기: 이 프레임 수까지 돌리다 멈추고 다시 시작한 뒤, RESTART_DEPTH 프레임까지의 모든 나열을 돌려요. */
const RESTART_PREFIX = 2;
const RESTART_DEPTH = 6;
/** 기준 실행의 길이(ms): 1ms 프레임으로 돌려 스케치의 시간표를 받아 적어요. 가장 긴 실행(9 × 100ms)보다 넉넉히 길어요. */
const REFERENCE_MS = DEPTH * 100 + 400;
/** 시작할 때의 프레임 시각. 브라우저의 requestAnimationFrame이 주는 시각처럼 0이 아닌 값이에요. */
const T0 = 5000;
/** 경계에 딱 걸린 값을 받아들이려고 두는 틈(ms) */
const EPSILON = 1e-6;

/**
 * 지금 코드가 속성을 어기는 것으로 알려진 수업이에요. 발견은 그대로 보고하고, 속성이나 범위를 고쳐 통과시키지 않아요.
 * 여기 적힌 수업은 "여전히 어기는지"를 확인해요. 고쳐서 더는 어기지 않으면 검사가 실패하니 그때 이 줄을 지워요.
 */
const KNOWN: Record<string, string> = {
  meet: '다음 깜빡임을 프레임 시각에서 다시 재요(phaseEnd = now + interval). 프레임이 늦은 만큼 깜빡일 때마다 밀려요.',
};

// ───────────── 실제 코드를 앱처럼 돌리기 ─────────────

/** Runner가 다루는 것: Runner.run()의 rig.start, Runner.tick()의 rig.update, Runner.stop()의 rig.stop */
interface Subject {
  start(io: SimIO): void;
  update(now: number, dt: number): void;
  stop(): void;
}

/** Workbench의 mountRig처럼 수업의 동작을 만들어요. 3D 부품은 만들지 않아요(mountCircuit은 start/update/stop을 runtime에 그대로 넘겨요). */
function mount(lesson: Lesson, values: Values): Subject {
  if (isCircuitLesson(lesson)) {
    const runtime = createRuntime(lesson, lesson.views?.[0] ?? 'module', {});
    runtime.setValues(values);
    return runtime;
  }
  return lesson.mount({ stage: {} as Stage, values });
}

/** 일어난 일 하나: 핀이 바뀌었거나 실행 기록에 한 줄이 남았어요. frame은 몇 번째 프레임에서였는지(0은 시작할 때) */
interface Happened {
  what: string;
  frame: number;
}

class Session {
  private now = T0;
  private frame = 0;
  private subject: Subject;
  happened: Happened[] = [];
  /** 프레임마다의 시각(시작한 뒤의 ms). times[0]은 시작한 때인 0이에요. */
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

  /** Stage.frame(): dt = min(now - last, 100), onTick(now, dt). 간격이 100 이하라서 dt는 간격 그대로예요. */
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

/** 1ms 프레임으로 돌린 기준 시간표: 일어난 일과 그 시각(ms) */
function reference(lesson: Lesson, values: Values): Happened[] {
  const session = new Session(lesson, values);
  session.start();
  for (let ms = 0; ms < REFERENCE_MS; ms++) session.step(1);
  return session.happened;
}

// ───────────── 속성 ─────────────

interface Broken {
  why: string;
  /** 어긴 일이 happened의 몇 번째인지. 나와야 할 일이 안 나온 것이면 happened.length예요. */
  index: number;
}

/**
 * 일어난 일들이 기준 시간표를 "시작 시각 하나"로 설명할 수 있는지 봐요.
 * 기준에서 c(ms)에 일어난 일이 i번째 프레임에 일어났다면, 시작 시각의 차이 d는
 *   times[i-1] - c < d < times[i] - c + 1   (그 일의 때가 i번째 프레임 안에 있어야 해요. +1은 기준의 눈금 1ms)
 * 을 만족해야 해요. 모든 일에 맞는 d가 하나라도 있으면 밀림이 없는 거예요. 없으면 어긴 첫 일을 돌려줘요.
 *
 * 스케치의 0ms는 실행을 시작한 때와 첫 프레임 사이에 있어야 해요. 그래서 d는 -1(기준의 첫 프레임)과 times[1] 사이예요.
 * 이 조건이 없으면, 다시 실행했을 때 앞선 실행만큼 앞질러 시작하는 것을 "시작 시각이 다를 뿐"이라고 넘기게 돼요.
 */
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
  // 다음에 일어날 일이 아직 안 일어났다면, 그 일의 때는 마지막 프레임보다 뒤여야 해요.
  const next = ref[seen.length];
  if (next && Math.max(lo, times[times.length - 1] - next.frame) >= hi) {
    return { why: `${next.what}가 일어났어야 하는데 아직 일어나지 않았어요.`, index: seen.length };
  }
  return null;
}

// ───────────── 모든 경우 돌리기 ─────────────

interface Finding {
  values: Values;
  /** 다시 실행하기 전에 돌린 프레임들. 처음 실행에서 어겼으면 비어 있어요. */
  before: number[];
  gaps: number[];
  seen: Happened[];
  times: number[];
  broken: Broken;
}

/** 길이 length의 모든 간격 나열을 차례로 넘겨요. visit이 true를 돌려주면 멈춰요. */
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

/** 짧은 나열부터 돌려서, 속성을 어기는 가장 짧은 나열을 찾아요. 없으면 null이에요. */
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

  // 처음 실행: 길이 1부터 DEPTH까지
  for (let length = 1; length <= DEPTH; length++) {
    if (eachSequence(length, (gaps) => check([], gaps))) return finding;
  }
  // 멈췄다 다시 실행: 앞선 실행이 남긴 것이 없어야 해요.
  for (let prefix = 1; prefix <= RESTART_PREFIX; prefix++) {
    for (let length = 1; length <= RESTART_DEPTH; length++) {
      if (eachSequence(prefix, (before) => eachSequence(length, (gaps) => check(before, gaps)))) return finding;
    }
  }
  return null;
}

/** 값의 범위: 슬라이더 값마다 가장 작은 값과 그다음 값. 변화가 잦아서 밀림이 적은 프레임 수에서 드러나요. */
function valueSets(lesson: Lesson): Values[] {
  let sets: Values[] = [defaults(lesson)];
  for (const param of lesson.params) {
    if (param.type !== 'range') continue;
    sets = sets.flatMap((values) => [param.min, param.min + param.step].map((value) => ({ ...values, [param.key]: value })));
  }
  return sets;
}

// ───────────── 보고 ─────────────

const ms = (value: number) => `${Math.round(value * 100) / 100}ms`;

/** 어긴 경우를 코드의 말로 풀어 써요: 어떤 프레임에서, 무엇이, 기준보다 얼마나 밀렸는지 */
function story(lesson: Lesson, finding: Finding): string {
  const ref = reference(lesson, finding.values);
  const ranged = Object.fromEntries(lesson.params.filter((p) => p.type === 'range').map((p) => [p.key, finding.values[p.key]]));
  const lines = [`${lesson.id} ${JSON.stringify(ranged)}`];
  if (finding.before.length) lines.push(`  먼저 프레임 간격 [${finding.before.join(', ')}]ms로 실행하다 멈추고, 다시 실행했어요.`);
  lines.push(`  프레임 간격 [${finding.gaps.join(', ')}]ms로 실행했어요. 프레임의 시각은 ${finding.times.slice(1).map(ms).join(', ')}예요.`);
  const firstSeen = finding.seen.find((event) => event.frame > 0);
  const firstRef = ref.find((event) => event.frame > 0);
  /** 첫 변화가 나온 프레임에서 잰 시각 */
  const since = (frame: number) => finding.times[frame] - (firstSeen ? finding.times[firstSeen.frame] : 0);
  /** 스케치의 시간표에서 첫 변화 뒤 몇 ms인지 */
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
