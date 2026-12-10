import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { generateStaticParams } from '@/app/lessons/[id]/page';
import { checkBreadboard } from '@/circuit/netlist';
import { isSignal } from '@/circuit/pins';
import { planWiring } from '@/circuit/plan';
import { createRuntime } from '@/circuit/runtime';
import { recordIO } from '@/circuit/testing';
import { panelsOf, partsOf, viewsOf, wiringOf } from '@/circuit/views';
import { panelKeys, resetValues, routeParams } from '@/lib/controls';
import { isComplete, progressOf } from '@/lib/progress';
import { sketchLines, sketchSource, templateValues } from '@/lib/sketch';
import { isRail } from '@/scene/grid';
import layout from '@/scene/uno-layout.json';
import { lessons, locate, unitLabel, units } from './index';
import { defaults, isCircuitLesson, isVisible, type Check, type CircuitLesson, type Lesson } from './types';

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

  it('예전 수업 네 개의 id가 그대로 있어요 (저장된 값과 주소가 유지돼요)', () => {
    const ids = lessons.map((lesson) => lesson.id);
    for (const id of ['meet', 'blink', 'knob', 'servo']) expect(ids).toContain(id);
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

  it('"보드 알아보기"는 보드만 보여 주고, 보드의 각 부분이 카드예요. 스케치가 없어서 확인 항목을 다 체크하면 끝나요', () => {
    const board = lessons[0];
    expect(board.code).toBeUndefined();
    expect(board.optional).toBeFalsy();
    expect(board.checks?.length).toBeGreaterThan(0);
    expect(partsOf(board, undefined).map((part) => part.id)).toEqual([
      'board-usb',
      'board-mcu',
      'board-digital',
      'board-jack',
      'board-power',
      'board-analog',
    ]);
    expect(isComplete(board, [], {})).toBe(false);
    expect(isComplete(board, [], { board: board.checks!.map((check) => check.id) })).toBe(true);
  });

  it('묶음의 짧은 이름: 일차가 있으면 "n일차", 없으면 제목', () => {
    expect(units.map(unitLabel)).toEqual(['시작하기', '1일차', '2일차', '3일차', '4일차', '5일차', '6일차', '7일차', '8일차', '9일차', '더 해 보기']);
  });

  it('"시작하기" 다음에 일차 묶음이 일차 순서대로 놓이고, 나머지 이름 붙은 묶음은 그 뒤에 와요', () => {
    expect(units[0]).toMatchObject({ id: 'start', title: '시작하기' });
    expect(units[0].day).toBeUndefined();
    const days = units.slice(1).map((unit) => unit.day);
    const named = days.indexOf(undefined);
    expect(days.slice(0, named)).toEqual(days.slice(0, named).map((_, i) => i + 1));
    expect(days.slice(named).every((day) => day === undefined)).toBe(true);
  });

  it('1일차는 원본의 세 단계 순서대로예요', () => {
    expect(units.find((unit) => unit.id === 'day-01')!.lessons.map((lesson) => [lesson.id, lesson.source?.step])).toEqual([
      ['circuit', 'circuit'],
      ['meet', 'upload'],
      ['blink', 'tempo'],
    ]);
  });

  it('"더 해 보기"의 수업은 선택 활동이라 진도에 넣지 않아요', () => {
    const extra = units.find((unit) => unit.id === 'extra')!;
    expect(extra.lessons.map((lesson) => [lesson.id, lesson.optional])).toEqual([
      ['knob', true],
      ['parking-light', true],
    ]);
    // 진도의 전체 수는 "시작하기"와 일차 묶음에 든 필수 수업의 수예요. 일차 묶음 안의 선택 활동(6일차)은 넣지 않아요.
    const required = units
      .filter((unit) => unit.day || unit.id === 'start')
      .flatMap((unit) => unit.lessons)
      .filter((lesson) => !lesson.optional);
    expect(progressOf(lessons, [], {}).total).toBe(required.length);
    expect(required).toHaveLength(29);
  });

  it('확인 항목 id가 모든 수업에 걸쳐 겹치지 않아요', () => {
    const ids = lessons.flatMap((lesson) => lesson.checks?.map((check) => check.id) ?? []);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('스케치가 없는 수업에는 확인 항목이 있어요 (없으면 끝낼 방법이 없어요)', () => {
    for (const lesson of lessons) {
      if (lesson.code === undefined) expect(lesson.checks?.length, lesson.id).toBeGreaterThan(0);
    }
  });

  it('요약에는 코드 표시(`)를 쓰지 않아요 (글자 그대로 보여 줘요)', () => {
    for (const lesson of lessons) expect(lesson.summary, lesson.id).not.toContain('`');
  });
});

describe('스케치 템플릿', () => {
  it.each(each(withSketch))('%s: 자리표시자가 모두 실험 값이나 수업이 만든 값이에요', (_id, lesson) => {
    const values = defaults(lesson);
    const known = new Set(Object.keys(templateValues(lesson, values)));
    const sources = [lesson.code!, ...lesson.params.flatMap((p) => (p.type === 'choice' ? p.options.map((o) => o.code ?? '') : []))];
    for (const source of sources) {
      for (const [, key] of source.matchAll(/\{\{(\w+)\}\}/g)) expect(known, `{{${key}}}`).toContain(key);
    }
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
    // 레일에서 나눠 받는 선(from)은 보드 핀에 꽂지 않아요.
    const wires = planWiring(lesson.circuit, view).wires.filter((wire) => !wire.from);
    for (const wire of wires) expect(pins, wire.lead).toContain(wire.pin);
    expect(new Set(wires.map((wire) => wire.pin)).size).toBe(wires.length);
  });

  it.each(cases)('%s (%s): 브레드보드 보기는 꽂는 구멍이, 모듈 보기는 단자(또는 전원 레일)가 있어요', (_id, view, lesson) => {
    for (const wire of planWiring(lesson.circuit, view).wires) {
      const rail = wire.hole !== undefined && isRail(wire.hole.row);
      // 브레드보드에 꽂지 않는 부품(서보, 건전지 팩)은 두 보기에서 단자에 꽂아요.
      const standalone = lesson.circuit[wire.lead.split('.')[0]].footprint(view).standalone;
      expect(wire.hole !== undefined, wire.lead).toBe(rail || (view === 'breadboard' && !standalone));
      if (wire.from) expect(isRail(wire.from.row), wire.lead).toBe(true);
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

  it.each(screens)('%s (%s): 부품을 조작하는 값(on)은 그 화면에 있는 부품이나 판을 가리켜요', (_id, _view, lesson, view) => {
    const ids = [...partsOf(lesson, view).map((part) => part.id), ...panelsOf(lesson)];
    const shown = lesson.params.filter((param) => isVisible(param, defaults(lesson), view));
    for (const param of shown) if (param.on) expect(ids, param.key).toContain(param.on);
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
      expect(part.about.length, part.id).toBeGreaterThan(0);
      expect(part.about.length, part.id).toBeLessThanOrEqual(64);
      // 카드는 코드 표시(`)를 풀어 주지 않아요. 자세한 글(detail)은 조작 카드가 풀어 줘요.
      expect(`${part.name}${part.about}`, part.id).not.toContain('`');
      // 상표는 보드 설계의 출처를 밝히는 곳에만 적어요.
      expect(`${part.name}${part.about}${part.detail ?? ''}`, part.id).not.toMatch(/arduino|아두이노/i);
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
        // 다른 부품의 한 부분(전원 레일 → 브레드보드)은 카드가 따로 없어요.
        // 선 없이 놓이는 부품(시간 띠)도 카드가 있어요.
        const present = (footprint.leads.length > 0 || footprint.legs.length > 0 || Boolean(footprint.standalone)) && !footprint.partOf;
        expect(Boolean(footprint.card), `${name} (${view})`).toBe(present);
      }
    }
  });

  it('보드만 보는 수업은 보드의 각 부분이 카드예요', () => {
    const meet = lessons.find((lesson) => lesson.id === 'meet')!;
    const parts = partsOf(meet, undefined);
    expect(parts).toHaveLength(8);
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
  const runtime = createRuntime(lesson, viewsOf(lesson)[0], { setValue() {} });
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
});

/**
 * 부품과 짝인 스케치 값: 수업 → 부품 → 값. 그 부품의 조작 카드에도 보여요.
 * 부품이 하는 일을 정하는 값과 그 신호의 상수는 그 부품에, 읽는 간격은 재는 부품에, 기준값과 부등호는 반응하는 부품에 둬요.
 */
const PAIRS: Record<string, Record<string, string[]>> = {
  meet: { 'board-led': ['interval'] },
  // 모듈 보기에서는 L LED, 브레드보드 보기에서는 꽂은 LED
  blink: { 'board-led': ['onMs', 'offMs'], led: ['onMs', 'offMs'] },
  'traffic-red-blink': { lamp: ['onMs', 'offMs'] },
  'traffic-sequence': { lamp: ['redMs', 'greenMs', 'yellowMs'] },
  'traffic-pattern': { lamp: ['redMs', 'greenMs', 'yellowMs', 'restMs'] },
  'pwm-brightness': { lamp: ['brightness'] },
  'pwm-fade-up': { lamp: ['stepMs', 'pauseMs'] },
  'pwm-breathe': { lamp: ['upMs', 'downMs'] },
  'light-sensor-read': { sensor: ['intervalMs'] },
  'light-measure': { sensor: ['intervalMs'] },
  'smart-light-measure': { sensor: ['intervalMs'] },
  'smart-light-condition': { lamp: ['threshold', 'compare'], sensor: ['intervalMs'] },
  'smart-streetlight': { lamp: ['threshold', 'compare'], sensor: ['intervalMs'] },
  'button-module-read': { button: ['intervalMs'] },
  'button-toggle-edge': { button: ['pressedLevel'] },
  'button-toggle-debounce': { button: ['pressedLevel', 'debounceMs'] },
  'millis-interval-blink': { lamp: ['interval'] },
  sonar: { sonar: ['intervalMs'] },
  'active-buzzer': { buzzer: ['buzzerOn', 'soundTime', 'pauseTime'] },
  'parking-alarm': { buzzer: ['alarmDistance', 'compare', 'buzzerOn'], sonar: ['intervalMs'] },
  servo: { servo: ['minAngle', 'centerAngle', 'maxAngle', 'holdMs'] },
  'light-servo-map': { sensor: ['lightMin', 'lightMax', 'intervalMs'], servo: ['minAngle', 'maxAngle'] },
  'servo-gate': { servo: ['thresholdDistance', 'compare', 'closedAngle', 'openAngle'], sonar: ['intervalMs'] },
  'millis-concept': { clock: ['changedAt', 'wait'] },
  'millis-traffic-red': { lamp: ['interval'] },
  'millis-traffic-independent': { lamp: ['redInterval', 'yellowInterval', 'greenInterval'] },
  'door-button-debounce': { button: ['pressedLevel', 'debounceMs'] },
  'door-basic': { button: ['pressedLevel', 'debounceMs'], servo: ['closedAngle', 'openAngle', 'openDuration'] },
  'door-extend': { button: ['pressedLevel', 'debounceMs'], servo: ['closedAngle', 'openAngle', 'openDuration'] },
  knob: { led: ['threshold'] },
  'parking-light': { lamp: ['nearDistance', 'farDistance'], sonar: ['intervalMs'] },
};

/** 조작 카드에 두지 않는 스케치 값: 코드의 짜임을 고르는 값, 짝인 부품이 화면에 없는 값 */
const PANEL_ONLY: Record<string, string[]> = {
  'traffic-sequence': ['greenOff'],
  'traffic-pattern': ['order', 'rest'],
  'light-servo-map': ['mapTo'],
  knob: ['mode'],
  'millis-elapsed-time': ['interval', 'printMs'],
  'door-states': ['rule', 'state', 'event'],
};

describe('부품과 짝인 스케치 값', () => {
  const viewsFor = (lesson: Lesson) => (viewsOf(lesson).length ? viewsOf(lesson) : [undefined]);
  const idsOf = (lesson: Lesson, view: ReturnType<typeof viewsFor>[number]) => [...partsOf(lesson, view).map((part) => part.id), ...panelsOf(lesson)];
  /** 조건이 붙은 값(showIf)도 모두 보이게 한 값 */
  const allShown = (lesson: Lesson) => ({
    ...defaults(lesson),
    ...Object.fromEntries(lesson.params.flatMap((param) => (param.showIf ? [[param.showIf.key, param.showIf.value]] : []))),
  });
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

  it('짝인 값은 보기마다 그 부품의 조작 카드와 "스케치 값"에 함께 놓여요', () => {
    for (const lesson of lessons) {
      const wanted = PAIRS[lesson.id] ?? {};
      for (const view of viewsFor(lesson)) {
        const ids = idsOf(lesson, view);
        const placed = routeParams(lesson, allShown(lesson), view, ids);
        const sketch = new Set([...placed.sketch, ...placed.measure].map((param) => param.key));
        const actual = Object.fromEntries(
          Object.entries(placed.byPart)
            .map(([part, list]) => [part, list.filter((param) => param.pair !== undefined).map((param) => param.key)] as const)
            .filter(([, list]) => list.length),
        );
        const expected = Object.fromEntries(Object.entries(wanted).filter(([part]) => ids.includes(part)));
        expect(actual, `${lesson.id} (${view ?? '보기 없음'})`).toEqual(expected);
        for (const list of Object.values(actual)) for (const key of list) expect(sketch.has(key), `${lesson.id}.${key}`).toBe(true);
        // 한 값의 조절기는 조작 카드 한 곳에만 있어요.
        const inCards = Object.values(placed.byPart).flatMap((list) => list.map((param) => param.key));
        expect(new Set(inCards).size, lesson.id).toBe(inCards.length);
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

  it('코드의 짜임을 고르는 값과 보드만 있는 수업의 값은 조작 카드에 두지 않아요', () => {
    for (const [id, keys] of Object.entries(PANEL_ONLY)) {
      const lesson = lessons.find((one) => one.id === id)!;
      for (const view of viewsFor(lesson)) {
        const placed = routeParams(lesson, allShown(lesson), view, idsOf(lesson, view));
        const inCards = Object.entries(placed.byPart)
          .filter(([part]) => !panelsOf(lesson).includes(part))
          .flatMap(([, list]) => list.map((param) => param.key));
        for (const key of keys) {
          expect(lesson.params.some((param) => param.key === key), `${id}.${key}`).toBe(true);
          expect(inCards, `${id}.${key}`).not.toContain(key);
        }
      }
    }
  });

  it('3D 화면을 쓸 수 없으면 모든 값이 수업 패널에 한 번씩만 나와요', () => {
    for (const lesson of lessons) {
      for (const view of viewsFor(lesson)) {
        const placed = routeParams(lesson, allShown(lesson), view, null);
        expect(placed.byPart, lesson.id).toEqual({});
        const shown = [...placed.sketch, ...placed.measure].map((param) => param.key);
        expect(new Set(shown).size, lesson.id).toBe(shown.length);
      }
    }
  });

  it('맞물린 값(constrain)은 기본값끼리 어긋나지 않아요', () => {
    for (const lesson of lessons) {
      if (!lesson.constrain) continue;
      for (const param of lesson.params) {
        const next = defaults(lesson);
        lesson.constrain(next, param.key);
        expect(next, `${lesson.id}: ${param.key}`).toEqual(defaults(lesson));
      }
    }
  });

  it('값이 맞물린 수업에서도 "기본값"은 어떤 상태에서든 그 자리의 값을 모두 기본값으로 되돌려요', () => {
    // 늘 같은 순서로 나오는 난수 (실패하면 다시 돌려도 같은 경우가 나와요)
    let seed = 20261211;
    const random = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)];
    /** 사용자가 조절기를 이리저리 움직인 뒤의 값: 값마다 아무 값이나 고르고, 바꿀 때마다 맞물림을 거쳐요. */
    const anyState = (lesson: Lesson) => {
      const state = defaults(lesson);
      for (let turn = 0; turn < 12; turn++) {
        const param = pick(lesson.params);
        if (param.type === 'range') state[param.key] = param.min + Math.round((random() * (param.max - param.min)) / param.step) * param.step;
        else if (param.type === 'choice') state[param.key] = pick(param.options).value;
        else continue;
        lesson.constrain?.(state, param.key);
      }
      return state;
    };
    let tried = 0;
    for (const lesson of lessons) {
      if (!lesson.constrain) continue;
      const base = defaults(lesson);
      for (const view of viewsFor(lesson)) {
        const placed = routeParams(lesson, allShown(lesson), view, idsOf(lesson, view));
        // 조작 카드마다의 "기본값"과 "스케치 값"의 "기본값"
        const spots = [...Object.entries(placed.byPart).map(([part, list]) => [part, list.map((param) => param.key)] as const), ['스케치 값', panelKeys(lesson, placed)] as const];
        for (const [spot, keys] of spots) {
          for (let round = 0; round < 40; round++) {
            const from = anyState(lesson);
            const next = resetValues(lesson, from, keys);
            for (const key of keys) expect(next[key], `${lesson.id} [${view}] ${spot}의 ${key}, 시작 ${JSON.stringify(from)}`).toBe(base[key]);
            // 되돌리지 않은 값과도 어긋나지 않아요: 어느 값으로 맞물림을 다시 걸어도 그대로예요.
            for (const param of lesson.params) {
              const again = { ...next };
              lesson.constrain(again, param.key);
              expect(again, `${lesson.id} [${view}] ${spot}을 되돌린 뒤 ${param.key}, 시작 ${JSON.stringify(from)}`).toEqual(next);
            }
            tried++;
          }
        }
      }
    }
    // millis-concept, light-servo-map, servo, parking-light가 들어 있어요.
    expect(tried).toBeGreaterThan(400);
  });
});
