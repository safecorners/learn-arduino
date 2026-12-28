import { describe, expect, it } from 'vitest';
import { createRuntime } from '@/circuit/runtime';
import { lessons } from '@/lessons';
import { defaults, isCircuitLesson, type Lesson, type Rig, type SimIO, type Values } from '@/lessons/types';
import type { Stage } from '@/scene/stage';

const GAPS = [16.67, 33.33, 60, 100];
const DEPTH = 9;
const MAX_FRAMES_BEFORE_RESTART = 2;
const MAX_FRAMES_AFTER_RESTART = 6;
const LONGEST_RUN_MS = DEPTH * 100;
const REFERENCE_RUN_MS = LONGEST_RUN_MS + 400;
const REFERENCE_FRAME_MS = 1;
const RAF_TIME_AT_START_MS = 5000;
const BOUNDARY_SLACK_MS = 1e-6;

const KNOWN: Record<string, string> = {};

type RunnerDrivenRig = Pick<Rig, 'start' | 'update' | 'stop'>;

function mount(lesson: Lesson, values: Values): RunnerDrivenRig {
  if (isCircuitLesson(lesson)) {
    const runtime = createRuntime(lesson, lesson.views?.[0] ?? 'module', {});
    runtime.setValues(values);
    return runtime;
  }
  return lesson.mount({ stage: {} as Stage, values });
}

interface PinOrLogEvent {
  what: string;
  frame: number;
}

class Session {
  private now = RAF_TIME_AT_START_MS;
  private frame = 0;
  private rig: RunnerDrivenRig;
  happened: PinOrLogEvent[] = [];
  msAtFrame = [0];

  constructor(lesson: Lesson, values: Values) {
    this.rig = mount(lesson, values);
  }

  private io: SimIO = {
    pin: (name, level) => this.happened.push({ what: `${name} → ${level ? 'HIGH' : 'LOW'}`, frame: this.frame }),
    log: (line) => this.happened.push({ what: `기록 "${line}"`, frame: this.frame }),
    highlight: () => {},
  };

  start(): void {
    this.frame = 0;
    this.happened = [];
    this.msAtFrame = [0];
    this.rig.start(this.io);
  }

  step(gap: number): void {
    this.now += gap;
    this.frame += 1;
    this.msAtFrame.push(this.msAtFrame[this.frame - 1] + gap);
    this.rig.update(this.now, gap);
  }

  stop(): void {
    this.rig.stop();
  }
}

const referenceMs = (event: PinOrLogEvent) => event.frame * REFERENCE_FRAME_MS;

function referenceEvents(lesson: Lesson, values: Values): PinOrLogEvent[] {
  const session = new Session(lesson, values);
  session.start();
  for (let ms = 0; ms < REFERENCE_RUN_MS; ms += REFERENCE_FRAME_MS) session.step(REFERENCE_FRAME_MS);
  return session.happened;
}

interface Broken {
  why: string;
  eventIndex: number;
}

function drift(ref: readonly PinOrLogEvent[], seen: readonly PinOrLogEvent[], msAtFrame: readonly number[]): Broken | null {
  let minStartOffset = -REFERENCE_FRAME_MS - BOUNDARY_SLACK_MS;
  let maxStartOffset = (msAtFrame[1] ?? 0) + BOUNDARY_SLACK_MS;
  for (let k = 0; k < seen.length; k++) {
    const expected = ref[k];
    const got = seen[k];
    if (!expected) return { why: '기준 시간표에는 더 일어날 일이 없는데 일이 일어났어요.', eventIndex: k };
    if (expected.what !== got.what) return { why: `일의 순서가 달라요. 기준은 ${expected.what}예요.`, eventIndex: k };
    if ((expected.frame === 0) !== (got.frame === 0)) return { why: '시작할 때 일어나는 일과 프레임에서 일어나는 일이 뒤바뀌었어요.', eventIndex: k };
    if (got.frame === 0) continue;
    if (got.frame > 1) minStartOffset = Math.max(minStartOffset, msAtFrame[got.frame - 1] - referenceMs(expected));
    if (expected.frame > 1) maxStartOffset = Math.min(maxStartOffset, msAtFrame[got.frame] - referenceMs(expected) + REFERENCE_FRAME_MS);
    if (minStartOffset >= maxStartOffset) return { why: '실행을 시작한 때를 0ms로 두고는 이 일의 때를 설명할 수 없어요.', eventIndex: k };
  }
  const nextExpected = ref[seen.length];
  if (nextExpected && Math.max(minStartOffset, msAtFrame[msAtFrame.length - 1] - referenceMs(nextExpected)) >= maxStartOffset) {
    return { why: `${nextExpected.what}가 일어났어야 하는데 아직 일어나지 않았어요.`, eventIndex: seen.length };
  }
  return null;
}

interface Finding {
  values: Values;
  gapsBeforeRestart: number[];
  gaps: number[];
  seen: PinOrLogEvent[];
  msAtFrame: number[];
  broken: Broken;
}

function someGapSequence(length: number, matches: (gaps: number[]) => boolean): boolean {
  const pick = new Array<number>(length).fill(0);
  for (;;) {
    if (matches(pick.map((i) => GAPS[i]))) return true;
    let at = length - 1;
    while (at >= 0 && pick[at] === GAPS.length - 1) pick[at--] = 0;
    if (at < 0) return false;
    pick[at] += 1;
  }
}

let runs = 0;

function findShortestViolation(lesson: Lesson, values: Values): Finding | null {
  const ref = referenceEvents(lesson, values);
  let finding: Finding | null = null;

  const check = (gapsBeforeRestart: number[], gaps: number[]): boolean => {
    runs += 1;
    const session = new Session(lesson, values);
    session.start();
    if (gapsBeforeRestart.length) {
      for (const gap of gapsBeforeRestart) session.step(gap);
      session.stop();
      session.start();
    }
    for (const gap of gaps) session.step(gap);
    const broken = drift(ref, session.happened, session.msAtFrame);
    if (broken) finding = { values, gapsBeforeRestart, gaps, seen: session.happened, msAtFrame: session.msAtFrame, broken };
    return broken !== null;
  };

  for (let length = 1; length <= DEPTH; length++) {
    if (someGapSequence(length, (gaps) => check([], gaps))) return finding;
  }
  for (let prefix = 1; prefix <= MAX_FRAMES_BEFORE_RESTART; prefix++) {
    for (let length = 1; length <= MAX_FRAMES_AFTER_RESTART; length++) {
      if (someGapSequence(prefix, (gapsBeforeRestart) => someGapSequence(length, (gaps) => check(gapsBeforeRestart, gaps)))) return finding;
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
  const ref = referenceEvents(lesson, finding.values);
  const ranged = Object.fromEntries(lesson.params.filter((p) => p.type === 'range').map((p) => [p.key, finding.values[p.key]]));
  const lines = [`${lesson.id} ${JSON.stringify(ranged)}`];
  if (finding.gapsBeforeRestart.length) lines.push(`  먼저 프레임 간격 [${finding.gapsBeforeRestart.join(', ')}]ms로 실행하다 멈추고, 다시 실행했어요.`);
  lines.push(`  프레임 간격 [${finding.gaps.join(', ')}]ms로 실행했어요. 프레임의 시각은 ${finding.msAtFrame.slice(1).map(ms).join(', ')}예요.`);
  const firstSeen = finding.seen.find((event) => event.frame > 0);
  const firstRef = ref.find((event) => event.frame > 0);
  const sinceFirstChange = (frame: number) => finding.msAtFrame[frame] - (firstSeen ? finding.msAtFrame[firstSeen.frame] : 0);
  const scheduledSinceFirstChange = (event: PinOrLogEvent | undefined) => (event && firstRef ? referenceMs(event) - referenceMs(firstRef) : NaN);
  finding.seen.forEach((event, k) => {
    if (event.frame === 0) return lines.push(`  · ${event.what}: 시작할 때`);
    const mark = k === finding.broken.eventIndex ? '  ← 여기서 어겨요' : '';
    lines.push(`  · ${event.what}: ${event.frame}번째 프레임(첫 변화 뒤 ${ms(sinceFirstChange(event.frame))}). 스케치의 시간표로는 첫 변화 뒤 ${ms(scheduledSinceFirstChange(ref[k]))}${mark}`);
  });
  lines.push(`  ${finding.broken.why}`);
  if (finding.broken.eventIndex === finding.seen.length) {
    const last = finding.msAtFrame.length - 1;
    lines.push(`  스케치의 시간표로는 첫 변화 뒤 ${ms(scheduledSinceFirstChange(ref[finding.seen.length]))}에 일어나요. ${last}번째 프레임은 첫 변화 뒤 ${ms(sinceFirstChange(last))}인데 그대로예요.`);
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
        .map((values) => findShortestViolation(lesson, values))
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
