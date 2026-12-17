import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { generateStaticParams } from '@/app/lessons/[id]/page';
import { checkBreadboard } from '@/circuit/netlist';
import { isSignal } from '@/circuit/pins';
import { planWiring } from '@/circuit/plan';
import { createRuntime } from '@/circuit/runtime';
import { recordIO } from '@/circuit/testing';
import { partsOf, viewsOf, wiringOf } from '@/circuit/views';
import { routeParams } from '@/lib/controls';
import { isComplete, progressOf } from '@/lib/progress';
import { sketchLines, sketchSource, templateValues } from '@/lib/sketch';
import type { Stage } from '@/scene/stage';
import layout from '@/scene/uno-layout.json';
import { lessons, locate, unitLabel, units } from './index';
import { defaults, isCircuitLesson, isVisible, type Check, type CircuitLesson, type Lesson, type SceneLesson } from './types';

const FIXTURES = fileURLToPath(new URL('./__fixtures__/sketches/', import.meta.url));
const fixture = (file: string) => readFileSync(FIXTURES + file, 'utf8').replace(/\n$/, '');

/** 원본 수업 문서. 원본 저장소의 web/content를 그대로 복사해 둔 곳이에요. */
const DOCS = fileURLToPath(new URL('../../docs/10days-arduino/', import.meta.url));

interface SourceStep {
  id: string;
  title: string;
  tag: string;
  checks: Check[];
}

interface SourceDay {
  title: string;
  subtitle: string;
  steps: SourceStep[];
  /** 문서에 실린 스케치: 파일 이름 → 코드 */
  sketches: Map<string, string>;
}

/** 원본 수업 문서(day-NN.mdx) 하나에서 단계 목록과 스케치를 읽어요. */
function sourceDay(day: number): SourceDay {
  const text = readFileSync(`${DOCS}day-${String(day).padStart(2, '0')}.mdx`, 'utf8');
  const meta = /^export const lesson = (\{[\s\S]*?\n\});?\s*$/m.exec(text);
  if (!meta) throw new Error(`${day}일차 문서에서 단계 목록을 찾지 못했어요.`);
  // scripts/sync-sketches.mjs와 같은 모양으로 찾아요.
  const samples = text.matchAll(/<CodeSample filename="([a-z0-9_]+\.ino)">\s*```cpp\n([\s\S]*?)\n```\s*<\/CodeSample>/g);
  return {
    ...(JSON.parse(meta[1]) as Omit<SourceDay, 'sketches'>),
    sketches: new Map([...samples].map(([, file, code]) => [file, code])),
  };
}

const withSketch = lessons.filter((lesson) => lesson.code !== undefined);
const circuits = lessons.filter(isCircuitLesson);
const each = <T extends Lesson>(list: T[]) => list.map((lesson) => [lesson.id, lesson] as const);

describe('수업 목록', () => {
  it('수업 id가 겹치지 않아요', () => {
    const ids = lessons.map((lesson) => lesson.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('수업 id는 주소에 그대로 쓸 수 있는 글자예요', () => {
    for (const { id } of lessons) expect(id).toMatch(/^[a-z][a-z0-9-]*$/);
  });

  it('시작하기와 1일차의 수업 넷이 순서대로 있어요 (id는 저장된 값과 주소에 쓰여요)', () => {
    expect(lessons.map((lesson) => lesson.id)).toEqual(['board', 'circuit', 'meet', 'blink']);
  });

  it('묶음 id가 겹치지 않고, 묶음마다 수업이 있어요', () => {
    expect(new Set(units.map((unit) => unit.id)).size).toBe(units.length);
    for (const unit of units) expect(unit.lessons.length).toBeGreaterThan(0);
  });

  it('수업마다 정적 주소를 하나씩 만들어요', () => {
    expect(generateStaticParams()).toEqual(lessons.map(({ id }) => ({ id })));
  });

  it('첫 화면은 "시작하기"의 1번 수업 "보드 알아보기"예요', () => {
    expect(lessons[0].id).toBe('board');
    expect(lessons[0].title).toBe('보드 알아보기');
    expect(units[0].id).toBe('start');
    expect(locate(lessons[0])).toEqual({ unit: units[0], number: 1 });
  });

  it('"보드 알아보기"는 보드만 보여 주고, 보드의 각 부분과 L LED가 카드예요', () => {
    const board = lessons[0];
    expect(partsOf(board, undefined).map((part) => part.id)).toEqual([
      'board-usb',
      'board-mcu',
      'board-digital',
      'board-jack',
      'board-power',
      'board-analog',
      'board-led',
    ]);
  });

  it('"보드 알아보기"는 스케치를 실행하고 확인 항목도 다 체크해야 끝나요', () => {
    const board = lessons[0];
    const checked = { board: board.checks.map((check) => check.id) };
    expect(isComplete(board, [], checked)).toBe(false);
    expect(isComplete(board, ['board'], {})).toBe(false);
    expect(isComplete(board, ['board'], checked)).toBe(true);
  });

  it('"보드 알아보기"의 확인 항목 id는 그대로예요 (체크가 이 id로 저장돼요)', () => {
    expect(lessons[0].checks.map((check) => check.id)).toEqual(['board-1', 'board-2']);
  });

  it('"보드 알아보기"만 끝냄의 조건을 따로 골라요', () => {
    expect(lessons.filter((lesson) => lesson.finish).map((lesson) => lesson.id)).toEqual(['board']);
  });

  it('"보드 알아보기"의 스케치는 setup()에서 L LED를 켜기만 하고, 원본이 없어요', () => {
    const board = lessons[0];
    const [setup, loop] = sketchSource(board, {}).split('void loop()');
    expect(setup).toMatch(/void setup\(\) \{\n  pinMode\(LED_BUILTIN, OUTPUT\);\n  digitalWrite\(LED_BUILTIN, HIGH\);\n\}/);
    // loop()에는 주석만 있어요.
    expect(loop.replace(/\/\/.*/g, '').replace(/\s/g, '')).toBe('{}');
    expect(board.params).toEqual([]);
    expect(board.source).toBeUndefined();
  });

  it('묶음의 짧은 이름: 일차가 있으면 "n일차", 없으면 제목', () => {
    expect(units.map(unitLabel)).toEqual(['시작하기', '1일차']);
  });

  it('"시작하기" 다음에 일차 묶음이 일차 순서대로 놓여요', () => {
    expect(units[0]).toMatchObject({ id: 'start', title: '시작하기' });
    expect(units[0].day).toBeUndefined();
    const days = units.slice(1).map((unit) => unit.day);
    expect(days).toEqual(days.map((_, i) => i + 1));
  });

  it('1일차는 원본의 세 단계 순서대로예요', () => {
    expect(units.find((unit) => unit.id === 'day-01')!.lessons.map((lesson) => [lesson.id, lesson.source?.step])).toEqual([
      ['circuit', 'circuit'],
      ['meet', 'upload'],
      ['blink', 'tempo'],
    ]);
  });

  it('진도의 전체 수는 수업의 수예요', () => {
    expect(progressOf(lessons, [], {})).toEqual({ done: 0, total: 4 });
  });

  it('확인 항목 id가 모든 수업에 걸쳐 겹치지 않아요', () => {
    const ids = lessons.flatMap((lesson) => lesson.checks.map((check) => check.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('모든 수업에 확인 항목이 있어요 (스케치가 없는 수업과 "보드 알아보기"는 이것을 다 체크해야 끝나요)', () => {
    for (const lesson of lessons) expect(lesson.checks.length, lesson.id).toBeGreaterThan(0);
  });

  it('요약에는 코드 표시(`)를 쓰지 않아요 (글자 그대로 보여 줘요)', () => {
    for (const lesson of lessons) expect(lesson.summary, lesson.id).not.toContain('`');
  });
});

describe('스케치 템플릿', () => {
  it.each(each(withSketch))('%s: 자리표시자가 모두 실험 값이나 수업이 만든 값이에요', (_id, lesson) => {
    const values = defaults(lesson);
    const known = new Set(Object.keys(templateValues(lesson, values)));
    for (const [, key] of lesson.code!.matchAll(/\{\{(\w+)\}\}/g)) expect(known, `{{${key}}}`).toContain(key);
  });

  it.each(each(withSketch))('%s: 코드에 나오는 값은 모든 보기에서 바꿀 수 있어요 (view를 적지 않아요)', (_id, lesson) => {
    // 코드는 보기와 상관없이 같아서, 어느 보기에서든 값 단추를 누르면 열 카드가 있어야 해요.
    const inCode = new Set([...lesson.code!.matchAll(/\{\{(\w+)\}\}/g)].map(([, key]) => key));
    const limited = lesson.params.filter((param) => inCode.has(param.key) && param.view !== undefined);
    expect(limited.map((param) => param.key)).toEqual([]);
  });

  it.each(each(withSketch))('%s: 기본값을 채운 코드에 자리표시자가 남지 않아요', (_id, lesson) => {
    expect(sketchSource(lesson, defaults(lesson))).not.toContain('{{');
  });

  it.each(each(withSketch))('%s: 고를 수 있는 값마다 자리표시자가 남지 않아요', (_id, lesson) => {
    for (const param of lesson.params) {
      if (param.type !== 'choice') continue;
      for (const option of param.options) {
        expect(sketchSource(lesson, { ...defaults(lesson), [param.key]: option.value })).not.toContain('{{');
      }
    }
  });
});

describe('원본 스케치', () => {
  const sourced = withSketch.filter((lesson) => lesson.source?.file);

  it.each(each(sourced))('%s: 기본값을 채운 코드가 원본 스케치와 글자 하나까지 같아요', (_id, lesson) => {
    expect(sketchSource(lesson, defaults(lesson))).toBe(fixture(lesson.source!.file!));
  });

  it('원본 없이 새로 쓴 스케치는 "보드 알아보기" 하나예요', () => {
    expect(withSketch.filter((lesson) => !sourced.includes(lesson)).map((lesson) => lesson.id)).toEqual(['board']);
  });

  it('원본 스케치 파일과 수업이 하나씩 짝을 이뤄요', () => {
    const files = readdirSync(FIXTURES).sort();
    expect(sourced.map((lesson) => lesson.source!.file!).sort()).toEqual(files);
  });
});

describe('원본 수업 문서 (docs/10days-arduino)', () => {
  const ported = lessons.filter((lesson) => lesson.source);
  const days = units.filter((unit) => unit.day !== undefined);
  const stepOf = ({ source }: Lesson) => sourceDay(source!.day).steps.find((step) => step.id === source!.step);
  /** 원본 단계 하나가 수업 하나로 옮겨졌나요? */
  const alone = ({ source }: Lesson) =>
    ported.filter((other) => other.source!.day === source!.day && other.source!.step === source!.step).length === 1;

  it.each(days.map((unit) => [unit.id, unit] as const))('%s: 묶음의 제목과 설명이 문서와 같아요', (_id, unit) => {
    const { title, subtitle } = sourceDay(unit.day!);
    expect([unit.title, unit.subtitle]).toEqual([title, subtitle]);
  });

  it.each(each(ported))('%s: 가리키는 단계가 그 일차의 문서에 있어요', (_id, lesson) => {
    expect(locate(lesson).unit.day).toBe(lesson.source!.day);
    expect(stepOf(lesson), `${lesson.source!.day}일차 ${lesson.source!.step}`).toBeDefined();
  });

  it.each(each(ported.filter(alone)))('%s: 제목, 꼬리표, 확인 항목이 그 단계와 같아요', (_id, lesson) => {
    const { title, tag, checks } = stepOf(lesson)!;
    expect({ title: lesson.title, tag: lesson.tag, checks: lesson.checks }).toEqual({ title, tag, checks });
  });

  it.each(each(ported.filter((lesson) => lesson.source!.file)))('%s: 비교용 스케치가 문서에 실린 스케치와 같아요', (_id, lesson) => {
    const { day, file } = lesson.source!;
    expect(fixture(file!)).toBe(sourceDay(day).sketches.get(file!));
  });
});

describe('회로와 배선', () => {
  const pins = new Set(Object.keys(layout.pins));
  const cases = circuits.flatMap((lesson) => viewsOf(lesson).map((view) => [lesson.id, view, lesson] as const));

  it('회로를 선언한 수업은 보기를 하나 이상 지원해요', () => {
    for (const lesson of circuits) expect(viewsOf(lesson).length, lesson.id).toBeGreaterThan(0);
  });

  it.each(cases)('%s (%s): 전선이 보드에 있는 핀에 하나씩 꽂혀요', (_id, view, lesson) => {
    const { wires } = planWiring(lesson.circuit, view);
    for (const wire of wires) expect(pins, wire.lead).toContain(wire.pin);
    expect(new Set(wires.map((wire) => wire.pin)).size).toBe(wires.length);
  });

  it.each(cases)('%s (%s): 브레드보드 보기는 꽂는 구멍이, 모듈 보기는 단자가 있어요', (_id, view, lesson) => {
    for (const wire of planWiring(lesson.circuit, view).wires) {
      expect(wire.hole !== undefined, wire.lead).toBe(view === 'breadboard');
    }
  });

  it.each(each(circuits.filter((lesson) => viewsOf(lesson).includes('breadboard'))))(
    '%s: 브레드보드 회로가 따라 꽂을 수 있는 올바른 회로예요',
    (_id, lesson) => {
      expect(checkBreadboard(lesson.circuit)).toEqual([]);
    },
  );

  it.each(each(circuits.filter((lesson) => viewsOf(lesson).length > 1)))(
    '%s: 부품이 있는 보기끼리는 스케치가 쓰는 핀이 같아요',
    (_id, lesson) => {
      const signals = viewsOf(lesson)
        .map((view) => planWiring(lesson.circuit, view).wires)
        .filter((wires) => wires.length)
        .map((wires) => wires.map((wire) => wire.pin).filter(isSignal).sort());
      for (const other of signals.slice(1)) expect(other).toEqual(signals[0]);
    },
  );
});

describe('부품 카드와 값의 자리', () => {
  /** 수업 × 보기 (보기가 없는 수업은 한 번) */
  const screens = lessons.flatMap((lesson) => {
    const views = viewsOf(lesson);
    return (views.length ? views : [undefined]).map((view) => [lesson.id, view ?? '-', lesson, view] as const);
  });
  const boardParts = new Set(layout.parts.map((part) => part.name));

  it.each(screens)('%s (%s): 부품 카드가 하나 이상 있고 id가 겹치지 않아요', (_id, _view, lesson, view) => {
    const ids = partsOf(lesson, view).map((part) => part.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(screens)('%s (%s): 부품을 조작하는 값(on)은 그 화면에 있는 부품을 가리켜요', (_id, _view, lesson, view) => {
    const ids = partsOf(lesson, view).map((part) => part.id);
    const shown = lesson.params.filter((param) => isVisible(param, view));
    for (const param of shown) if (param.on) expect(ids, param.key).toContain(param.on);
  });

  it.each(screens)('%s (%s): 보이는 값은 모두 조작 카드 한 곳에만 놓이고, 수업 패널에는 남지 않아요', (_id, _view, lesson, view) => {
    const ids = partsOf(lesson, view).map((part) => part.id);
    const placed = routeParams(lesson, view, ids);
    const inCards = Object.values(placed.byPart).flatMap((list) => list.map((param) => param.key));
    const visible = lesson.params.filter((param) => isVisible(param, view)).map((param) => param.key);
    expect(inCards.sort()).toEqual(visible.sort());
    expect(placed.sketch.map((param) => param.key)).toEqual([]);
  });

  it.each(screens)('%s (%s): 전선이 닿는 부품(part)은 그 화면에 있는 부품이에요', (_id, _view, lesson, view) => {
    const ids = partsOf(lesson, view).map((part) => part.id);
    for (const wire of wiringOf(lesson, view)?.wires ?? []) {
      expect(wire.part, wire.pin).toBeDefined();
      expect(ids, wire.pin).toContain(wire.part);
    }
  });

  it.each(screens)('%s (%s): 카드의 이름과 한 줄 설명은 글자 그대로 보여 줄 수 있어요', (_id, _view, lesson, view) => {
    for (const part of partsOf(lesson, view)) {
      expect(part.name.length, part.id).toBeGreaterThan(0);
      expect(part.name.length, part.id).toBeLessThanOrEqual(14);
      // 설명은 그 부분의 것 하나이거나, 구역마다 따로예요 (디지털 핀의 두 줄: 이름표에는 이름만 보여요).
      const abouts = part.areas ? part.areas.map((area) => area.about) : [part.about ?? ''];
      expect(part.areas ? part.about : undefined, part.id).toBeUndefined();
      for (const about of abouts) {
        expect(about.length, part.id).toBeGreaterThan(0);
        expect(about.length, part.id).toBeLessThanOrEqual(64);
      }
      const shown = [part.name, ...abouts, ...(part.areas ?? []).map((area) => area.name)].join('');
      // 카드는 코드 표시(`)를 풀어 주지 않아요. 자세한 글(detail)은 조작 카드가 풀어 줘요.
      expect(shown, part.id).not.toContain('`');
      // 상표는 보드 설계의 출처를 밝히는 곳에만 적어요.
      expect(`${shown}${part.detail ?? ''}`, part.id).not.toMatch(/arduino|아두이노/i);
    }
  });

  it.each(screens)('%s (%s): 보드 위의 부분은 설계 파일에 있는 부품 이름을 가리켜요', (_id, _view, lesson, view) => {
    for (const part of partsOf(lesson, view)) {
      for (const name of part.onBoard ?? []) expect(boardParts, part.id).toContain(name);
    }
  });

  it.each(each(circuits))('%s: 부품이 있는 보기마다 그 부품의 카드가 있어요', (_id, lesson) => {
    for (const view of viewsOf(lesson)) {
      for (const [name, spec] of Object.entries(lesson.circuit)) {
        const footprint = spec.footprint(view);
        const present = footprint.leads.length > 0 || footprint.legs.length > 0;
        expect(Boolean(footprint.card), `${name} (${view})`).toBe(present);
      }
    }
  });

  it('보드만 보는 수업은 보드의 각 부분이 카드예요', () => {
    const meet = lessons.find((lesson) => lesson.id === 'meet')!;
    const parts = partsOf(meet, undefined);
    expect(parts.map((part) => part.name)).toEqual([
      'L LED',
      '마이크로컨트롤러',
      'USB 포트',
      '전원 잭',
      '디지털 핀',
      '아날로그 입력',
      '전원 핀',
      '리셋 버튼',
    ]);
    expect(parts.every((part) => part.onBoard?.length)).toBe(true);
    expect(meet.params.map((param) => param.key)).not.toContain('part');
  });

  it('보드의 L LED만 쓰는 화면에는 보드와 L LED 카드가 있어요', () => {
    const blink = lessons.find((lesson) => lesson.id === 'blink')!;
    expect(partsOf(blink, 'module').map((part) => part.id)).toEqual(['board', 'board-led']);
    expect(partsOf(blink, 'breadboard').map((part) => part.id)).toEqual(['board', 'breadboard', 'led']);
  });
});

/** 회로 수업을 가상 시간으로 돌려요. */
function run(lesson: CircuitLesson, ms: number) {
  const runtime = createRuntime(lesson, viewsOf(lesson)[0], {});
  const rec = recordIO();
  runtime.setValues(defaults(lesson));
  runtime.start(rec.io);
  for (let t = 0; t < ms; t += 16) runtime.update(t, 16);
  return rec;
}

describe('실행', () => {
  const runnable = circuits.filter((lesson) => lesson.code !== undefined);

  it.each(each(runnable))('%s: 강조하는 줄이 모두 스케치에 있어요', (_id, lesson) => {
    const lines = sketchLines(lesson, defaults(lesson));
    const { lines: shown } = run(lesson, 10_000);
    expect(shown.length).toBeGreaterThan(0);
    for (const { snippet, nth } of shown) {
      if (snippet === null) continue;
      expect(lines.filter((line) => line.includes(snippet)).length, `${snippet} #${nth}`).toBeGreaterThan(nth);
    }
  });

  it.each(each(runnable))('%s: 스케치가 다루는 핀만 화면에 나와요', (_id, lesson) => {
    const used = new Set(viewsOf(lesson).flatMap((view) => planWiring(lesson.circuit, view).wires.map((wire) => wire.pin)));
    for (const { name } of run(lesson, 5_000).pins) expect(used, name).toContain(name);
  });

  it('board: 실행하면 L LED(13번 핀)를 한 번 켜고, 강조하는 줄이 모두 스케치에 있어요', () => {
    const board = lessons[0] as SceneLesson;
    const rig = board.mount({ stage: {} as Stage, values: {} });
    const rec = recordIO();
    // 멈췄다가 다시 실행해도 처음부터 똑같이 해요.
    for (const times of [1, 2]) {
      rig.start(rec.io);
      // LED를 켠 줄을 눈으로 볼 수 있게 잠깐 강조해 둬요.
      for (let t = 0; t < 500; t += 16) rig.update(t, 16);
      expect(rec.lines.at(-1)!.snippet).toBe('digitalWrite(LED_BUILTIN, HIGH)');
      for (let t = 500; t < 5_000; t += 16) rig.update(t, 16);
      rig.stop();
      expect(rec.pins).toEqual(Array(times).fill({ name: 'D13', level: 1 }));
      expect(rec.logs).toEqual(Array(times).fill('LED_BUILTIN(13) → HIGH'));
      expect(rec.lines.map((line) => line.snippet)).toEqual(
        Array(times).fill(['digitalWrite(LED_BUILTIN, HIGH)', 'void loop()']).flat(),
      );
    }
    const lines = sketchLines(board, {});
    for (const { snippet } of rec.lines) expect(lines.filter((line) => line.includes(snippet!)), snippet!).toHaveLength(1);
  });

  it('board: 켜자마자 멈추면 실행 줄을 더 옮기지 않아요', () => {
    const rig = (lessons[0] as SceneLesson).mount({ stage: {} as Stage, values: {} });
    const rec = recordIO();
    rig.start(rec.io);
    rig.update(0, 16);
    rig.stop();
    rig.update(5_000, 5_000);
    expect(rec.lines.map((line) => line.snippet)).toEqual(['digitalWrite(LED_BUILTIN, HIGH)']);
  });
});

/** 부품과 짝인 스케치 값: 수업 → 부품 → 값. 그 부품의 조작 카드에 놓여요. */
const PAIRS: Record<string, Record<string, string[]>> = {
  meet: { 'board-led': ['interval'] },
  // 모듈 보기에서는 L LED, 브레드보드 보기에서는 꽂은 LED
  blink: { 'board-led': ['onMs', 'offMs'], led: ['onMs', 'offMs'] },
};

describe('부품과 짝인 스케치 값', () => {
  const viewsFor = (lesson: Lesson) => (viewsOf(lesson).length ? viewsOf(lesson) : [undefined]);
  const idsOf = (lesson: Lesson, view: ReturnType<typeof viewsFor>[number]) => partsOf(lesson, view).map((part) => part.id);
  const pairsOf = (param: Lesson['params'][number]) => (param.pair === undefined ? [] : typeof param.pair === 'string' ? [param.pair] : param.pair);

  it('짝으로 적은 부품은 그 수업의 어느 보기에든 있어요', () => {
    for (const lesson of lessons) {
      const everywhere = new Set(viewsFor(lesson).flatMap((view) => idsOf(lesson, view)));
      for (const param of lesson.params) {
        for (const part of pairsOf(param)) expect(everywhere.has(part), `${lesson.id}.${param.key} → ${part}`).toBe(true);
      }
    }
  });

  it('부품만 조작하는 값(on)에는 짝을 적지 않아요', () => {
    for (const lesson of lessons) {
      for (const param of lesson.params) expect(param.on !== undefined && param.pair !== undefined, `${lesson.id}.${param.key}`).toBe(false);
    }
  });

  it('짝인 값은 보기마다 그 부품의 조작 카드 한 곳에만 놓여요', () => {
    for (const lesson of lessons) {
      const wanted = PAIRS[lesson.id] ?? {};
      for (const view of viewsFor(lesson)) {
        const ids = idsOf(lesson, view);
        const placed = routeParams(lesson, view, ids);
        const actual = Object.fromEntries(
          Object.entries(placed.byPart)
            .map(([part, list]) => [part, list.filter((param) => param.pair !== undefined).map((param) => param.key)] as const)
            .filter(([, list]) => list.length),
        );
        const expected = Object.fromEntries(Object.entries(wanted).filter(([part]) => ids.includes(part)));
        expect(actual, `${lesson.id} (${view ?? '보기 없음'})`).toEqual(expected);
        // 한 값의 조절기는 하나뿐이에요: 다른 카드에도, 수업 패널에도 없어요.
        const everywhere = [...Object.values(placed.byPart).flat(), ...placed.sketch].map((param) => param.key);
        expect(new Set(everywhere).size, lesson.id).toBe(everywhere.length);
      }
    }
  });

  it('표에 적은 부품은 모두 어느 보기에서든 쓰여요', () => {
    for (const [id, parts] of Object.entries(PAIRS)) {
      const lesson = lessons.find((one) => one.id === id);
      expect(lesson, id).toBeDefined();
      const everywhere = new Set(viewsFor(lesson!).flatMap((view) => idsOf(lesson!, view)));
      for (const part of Object.keys(parts)) expect(everywhere.has(part), `${id} → ${part}`).toBe(true);
    }
  });

  it('3D 화면을 쓸 수 없으면 그 보기에 보이는 값이 모두 수업 패널에 한 번씩만 나와요', () => {
    for (const lesson of lessons) {
      for (const view of viewsFor(lesson)) {
        const placed = routeParams(lesson, view, null);
        expect(placed.byPart, lesson.id).toEqual({});
        const shown = placed.sketch.map((param) => param.key);
        expect(new Set(shown).size, lesson.id).toBe(shown.length);
        expect(shown, lesson.id).toEqual(lesson.params.filter((param) => isVisible(param, view)).map((param) => param.key));
      }
    }
  });
});
