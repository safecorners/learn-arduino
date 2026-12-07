import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { TrafficLight } from '@/circuit/devices/traffic';
import { planWiring } from '@/circuit/plan';
import { createRuntime } from '@/circuit/runtime';
import { recordIO } from '@/circuit/testing';
import type { CircuitView } from '@/circuit/types';
import { resolveView, viewLabel, viewsOf } from '@/circuit/views';
import { sketchLines, sketchSource } from '@/lib/sketch';
import { defaults, isVisible, type ChoiceParam, type CircuitLesson, type Values } from '../types';
import { day2 } from './index';
import { trafficPattern } from './traffic-pattern';
import { trafficRedBlink } from './traffic-red-blink';
import { trafficSequence } from './traffic-sequence';

/** 한 순간에 켜져 있는 불빛을 r, y, g 글자로 (예: "g", "yg", 모두 꺼지면 "") */
type Lit = string;

/**
 * 수업을 가상 시간으로 돌려요. 10ms마다 켜져 있는 불빛을 보고, 바뀐 순간만 [시각, 불빛]으로 적어요.
 * change(t)로 실행 중에 실험 값을 바꿀 수 있어요.
 */
function run(
  lesson: CircuitLesson,
  values: Values,
  ms: number,
  { view = 'module', change }: { view?: CircuitView; change?: (t: number) => Values | undefined } = {},
) {
  const runtime = createRuntime(lesson, view, { setValue() {} });
  const rec = recordIO();
  const lamp = runtime.devices.lamp.handle as TrafficLight;
  // 잇지 않은 불빛은 켤 수 없으니 늘 꺼져 있어요.
  const lit = (): Lit => (['r', 'y', 'g'] as const).filter((light) => lamp[light].level).join('');
  const at: [number, Lit][] = [];
  let current = { ...defaults(lesson), ...values };
  runtime.setValues(current);
  runtime.start(rec.io);
  for (let t = 0; t <= ms; t += 10) {
    const next = change?.(t);
    if (next) runtime.setValues((current = { ...current, ...next }));
    runtime.update(t, t ? 10 : 0);
    if (at.at(-1)?.[1] !== lit()) at.push([t, lit()]);
  }
  return { at, rec, runtime, lamp };
}

describe('2일차 묶음', () => {
  it('모든 수업이 모듈 보기로 열리고, 두 보기를 지원해요', () => {
    for (const lesson of day2.lessons) {
      expect(resolveView(lesson, null), lesson.id).toBe('module');
      expect(viewsOf(lesson).map((view) => viewLabel(lesson, view)), lesson.id).toEqual(['모듈', '브레드보드']);
    }
  });

  it('수업마다 확인 항목이 2개예요', () => {
    for (const lesson of day2.lessons) expect(lesson.checks, lesson.id).toHaveLength(2);
  });
});

describe('traffic-red-blink: 빨간불부터 제어하기', () => {
  it('11번 핀이 1초 켜지고 1초 꺼지기를 되풀이해요', () => {
    const { at, rec } = run(trafficRedBlink, {}, 4100);
    expect(at).toEqual([
      [0, 'r'],
      [1000, ''],
      [2000, 'r'],
      [3000, ''],
      [4000, 'r'],
    ]);
    expect(rec.pins.map((pin) => `${pin.name} ${pin.level} ${pin.mode}`).slice(0, 3)).toEqual([
      'D11 1 digital',
      'D11 0 digital',
      'D11 1 digital',
    ]);
  });

  it('두 보기에서 똑같이 동작해요', () => {
    expect(run(trafficRedBlink, {}, 4100, { view: 'breadboard' }).at).toEqual(run(trafficRedBlink, {}, 4100).at);
  });

  it('켜져 있는 시간을 바꾸면 스케치의 첫 delay와 동작이 따라가요', () => {
    const values = { onMs: 300 };
    const source = sketchSource(trafficRedBlink, { ...defaults(trafficRedBlink), ...values });
    expect(source.match(/delay\(\d+\);/g)).toEqual(['delay(300);', 'delay(1000);']);
    expect(run(trafficRedBlink, values, 1400).at).toEqual([
      [0, 'r'],
      [300, ''],
      [1300, 'r'],
    ]);
  });

  it('꺼져 있는 시간은 따로 바꿀 수 있어요', () => {
    expect(run(trafficRedBlink, { offMs: 200 }, 1300).at).toEqual([
      [0, 'r'],
      [1000, ''],
      [1200, 'r'],
    ]);
  });

  it('실행한 줄을 스케치 순서대로 강조하고, 핀이 바뀐 기록을 남겨요', () => {
    const { rec } = run(trafficRedBlink, {}, 2200);
    expect(rec.lines.map(({ snippet, nth }) => `${snippet}#${nth}`)).toEqual([
      'pinMode(redPin, OUTPUT)#0',
      'digitalWrite(redPin, HIGH)#0',
      'delay(#0',
      'digitalWrite(redPin, LOW)#0',
      'delay(#1',
      'digitalWrite(redPin, HIGH)#0',
      'delay(#0',
    ]);
    expect(rec.logs).toEqual(['redPin(11) → HIGH', 'redPin(11) → LOW', 'redPin(11) → HIGH']);
  });

  it('멈추면 빨간불이 꺼져요', () => {
    const { runtime, lamp } = run(trafficRedBlink, {}, 100);
    expect(lamp.r.level).toBe(1);
    runtime.stop();
    expect(lamp.r.level).toBe(0);
  });

  it('모듈 보기: R을 11번 핀에, GND를 디지털 핀 쪽 GND에 이어요', () => {
    expect(planWiring(trafficRedBlink.circuit, 'module').wires.map((wire) => [wire.pin, wire.to])).toEqual([
      ['D11', '신호등 R'],
      ['GND.1', '신호등 GND'],
    ]);
  });

  it('브레드보드 보기: 점퍼선은 11번 핀과 GND 레일의 2개예요', () => {
    expect(planWiring(trafficRedBlink.circuit, 'breadboard').wires.map((wire) => [wire.pin, wire.to])).toEqual([
      ['D11', '빨간 LED 긴 다리 (+)'],
      ['GND.1', 'GND 레일 (−)'],
    ]);
  });
});

describe('traffic-sequence: 세 가지 불빛에 순서 주기', () => {
  const source = (values: Values = {}) => sketchSource(trafficSequence, { ...defaults(trafficSequence), ...values });

  it('빨강 3초 → 초록 3초 → 노랑 1초를 되풀이하고, 한 번에 하나만 켜져요', () => {
    const { at } = run(trafficSequence, {}, 14_100);
    expect(at).toEqual([
      [0, 'r'],
      [3000, 'g'],
      [6000, 'y'],
      [7000, 'r'],
      [10_000, 'g'],
      [13_000, 'y'],
      [14_000, 'r'],
    ]);
    expect(at.every(([, lit]) => lit.length === 1)).toBe(true);
  });

  it('두 보기에서 똑같이 동작해요', () => {
    expect(run(trafficSequence, {}, 8000, { view: 'breadboard' }).at).toEqual(run(trafficSequence, {}, 8000).at);
  });

  it('불빛마다 자기 핀을 써요: 빨강 11번, 초록 13번, 노랑 12번', () => {
    const { rec } = run(trafficSequence, {}, 7100);
    expect(rec.pins.map((pin) => `${pin.name}=${pin.level}`)).toEqual([
      'D11=1',
      'D11=0',
      'D13=1',
      'D13=0',
      'D12=1',
      'D12=0',
      'D11=1',
    ]);
    expect(rec.logs.slice(0, 4)).toEqual([
      'redPin(11) → HIGH',
      'redPin(11) → LOW',
      'greenPin(13) → HIGH',
      'greenPin(13) → LOW',
    ]);
  });

  it('시간을 바꾸면 그 시간대로 켜지고, 첫 줄의 주석이 초 단위로 따라가요', () => {
    const values = { redMs: 1000, greenMs: 500, yellowMs: 2500 };
    expect(run(trafficSequence, values, 4100).at).toEqual([
      [0, 'r'],
      [1000, 'g'],
      [1500, 'y'],
      [4000, 'r'],
    ]);
    expect(source(values).split('\n')[0]).toBe('// 2일차: 빨강 1초 → 초록 0.5초 → 노랑 2.5초');
    expect(source({ redMs: 1000 }).split('\n')[0]).toBe('// 2일차: 빨강 1초 → 초록 3초 → 노랑 1초');
  });

  it('초록불 끄는 줄을 빼면 스케치에서 그 줄만 사라져요', () => {
    const kept = source().split('\n');
    const skipped = source({ greenOff: 'skip' }).split('\n');
    expect(kept.filter((line) => line.includes('digitalWrite(greenPin, LOW);'))).toHaveLength(1);
    expect(skipped.join('\n')).not.toContain('digitalWrite(greenPin, LOW);');
    expect(skipped).toEqual(kept.filter((line) => !line.includes('digitalWrite(greenPin, LOW);')));
    // 다시 넣으면 원래 스케치예요.
    expect(source({ greenOff: 'keep' })).toBe(source());
  });

  it('초록불 끄는 줄을 빼면 초록불이 꺼지지 않고 다른 불빛과 함께 켜져요', () => {
    const { at, lamp } = run(trafficSequence, { greenOff: 'skip' }, 14_100);
    expect(at).toEqual([
      [0, 'r'],
      [3000, 'g'],
      [6000, 'yg'],
      [7000, 'rg'],
      [10_000, 'g'],
      [13_000, 'yg'],
      [14_000, 'rg'],
    ]);
    expect(lamp.g.level).toBe(1);
  });

  it('줄을 뺀 채로 실행해도 강조하는 줄이 모두 스케치에 있어요', () => {
    const values = { ...defaults(trafficSequence), greenOff: 'skip' };
    const lines = sketchLines(trafficSequence, values);
    const { rec } = run(trafficSequence, values, 9000);
    expect(rec.lines.length).toBeGreaterThan(8);
    for (const { snippet, nth } of rec.lines) {
      expect(lines.filter((line) => line.includes(snippet!)).length, `${snippet} #${nth}`).toBeGreaterThan(nth);
    }
    expect(rec.lines.some(({ snippet }) => snippet === 'digitalWrite(greenPin, LOW)')).toBe(false);
  });

  it('실행한 줄을 스케치 순서대로 강조해요', () => {
    const { rec } = run(trafficSequence, {}, 7400);
    expect(rec.lines.map(({ snippet, nth }) => `${snippet}#${nth}`)).toEqual([
      'pinMode(redPin, OUTPUT)#0',
      'pinMode(yellowPin, OUTPUT)#0',
      'pinMode(greenPin, OUTPUT)#0',
      'digitalWrite(redPin, HIGH)#0',
      'delay(#0',
      'digitalWrite(redPin, LOW)#0',
      'digitalWrite(greenPin, HIGH)#0',
      'delay(#1',
      'digitalWrite(greenPin, LOW)#0',
      'digitalWrite(yellowPin, HIGH)#0',
      'delay(#2',
      'digitalWrite(yellowPin, LOW)#0',
      'digitalWrite(redPin, HIGH)#0',
      'delay(#0',
    ]);
  });

  it('멈추면 모든 불빛이 꺼져요', () => {
    const { runtime, lamp } = run(trafficSequence, { greenOff: 'skip' }, 6500);
    expect([lamp.r.level, lamp.y.level, lamp.g.level]).toEqual([0, 1, 1]);
    runtime.stop();
    expect([lamp.r.level, lamp.y.level, lamp.g.level]).toEqual([0, 0, 0]);
  });

  it('두 보기 모두 점퍼선 4개를 11번, 12번, 13번 핀과 GND에 꽂아요', () => {
    for (const view of viewsOf(trafficSequence)) {
      expect(planWiring(trafficSequence.circuit, view).wires.map((wire) => [wire.lead, wire.pin, wire.colorName])).toEqual([
        ['lamp.r', 'D11', '주황'],
        ['lamp.y', 'D12', '노랑'],
        ['lamp.g', 'D13', '초록'],
        ['lamp.gnd', 'GND.1', '검정'],
      ]);
    }
  });

  it('브레드보드 보기: 빨간불의 부품과 GND 선은 앞 수업과 같은 구멍에 있어요', () => {
    const holes = (lesson: CircuitLesson) => {
      const { leads, legs } = lesson.circuit.lamp.footprint('breadboard');
      return {
        r: leads.find((lead) => lead.id === 'r')?.hole,
        gnd: leads.find((lead) => lead.id === 'gnd')?.hole,
        legs: legs.filter((leg) => leg.part.startsWith('빨간')),
      };
    };
    expect(holes(trafficSequence)).toEqual(holes(trafficRedBlink));
    expect(holes(trafficSequence).legs).toHaveLength(2);
  });
});

describe('traffic-pattern: 나만의 신호 패턴 만들기', () => {
  const source = (values: Values = {}) => sketchSource(trafficPattern, { ...defaults(trafficPattern), ...values });
  const order = trafficPattern.params.find((param) => param.key === 'order') as ChoiceParam;
  /** 스케치에서 불빛을 켜는 줄의 순서 (예: ['green', 'yellow', 'red']) */
  const turnedOn = (code: string) => [...code.matchAll(/digitalWrite\((\w+)Pin, HIGH\);/g)].map((match) => match[1]);
  const COLOR = { r: 'red', y: 'yellow', g: 'green' } as const;
  const lightsOf = (value: string) => [...value] as (keyof typeof COLOR)[];

  it('원본에 스케치가 없는 단계라서 비교할 파일이 없고, 스케치는 실행할 수 있어요', () => {
    expect(trafficPattern.source).toEqual({ day: 2, step: 'pattern' });
    expect(trafficPattern.code).toBeDefined();
  });

  it('기본값의 스케치는 핀 이름 선언부터 끝까지 traffic_sequence.ino와 같아요', () => {
    const fixtures = fileURLToPath(new URL('../__fixtures__/sketches/', import.meta.url));
    const original = readFileSync(`${fixtures}traffic_sequence.ino`, 'utf8').replace(/\n$/, '');
    const fromPins = (code: string) => code.slice(code.indexOf('const int redPin'));
    expect(fromPins(source())).toBe(fromPins(original));
    expect(source().split('\n').slice(0, 3)).toEqual([
      '// 2일차: 나만의 신호 패턴',
      '// 빨강 3초 → 초록 3초 → 노랑 1초',
      '// 모두 쉬는 시간: 없음',
    ]);
  });

  it('기본값으로 실행하면 앞 수업과 똑같이 켜져요', () => {
    expect(run(trafficPattern, {}, 14_100).at).toEqual(run(trafficSequence, {}, 14_100).at);
  });

  it('고를 수 있는 순서는 세 불빛을 늘어놓는 여섯 가지예요', () => {
    expect(order.options.map((option) => option.label)).toEqual([
      '빨강 → 초록 → 노랑',
      '빨강 → 노랑 → 초록',
      '초록 → 노랑 → 빨강',
      '초록 → 빨강 → 노랑',
      '노랑 → 빨강 → 초록',
      '노랑 → 초록 → 빨강',
    ]);
    expect(new Set(order.options.map((option) => [...option.value].sort().join(''))).size).toBe(1);
    expect(new Set(order.options.map((option) => option.value)).size).toBe(6);
  });

  it.each(order.options.map((option) => [option.label, option.value] as const))(
    '%s: 스케치의 묶음 순서와 불빛이 켜지는 순서가 같아요',
    (_label, value) => {
      const lights = lightsOf(value);
      const values = { order: value, redMs: 1500, greenMs: 1000, yellowMs: 500 };
      expect(turnedOn(source(values))).toEqual(lights.map((light) => COLOR[light]));
      // 묶음마다 켜기 → 기다리기 → 끄기가 이 순서로 붙어 있어요.
      const ms = { r: 1500, g: 1000, y: 500 };
      const blocks = lights.map((light) =>
        [`digitalWrite(${COLOR[light]}Pin, HIGH);`, `delay(${ms[light]});`, `digitalWrite(${COLOR[light]}Pin, LOW);`].join('\n  '),
      );
      expect(source(values)).toContain(`void loop() {\n  ${blocks.join('\n\n  ')}\n}`);
      // 불빛은 그 순서로, 각자의 시간만큼 켜져요.
      let t = 0;
      const expected = [...lights, lights[0]].map((light) => {
        const row = [t, light] as [number, string];
        t += ms[light];
        return row;
      });
      expect(run(trafficPattern, values, 3100).at).toEqual(expected);
    },
  );

  it('쉬는 시간을 넣으면 loop()의 끝에 delay가 생기고, 그동안 모든 불빛이 꺼져 있어요', () => {
    const values = { rest: 'on', restMs: 500 };
    const lines = source(values).split('\n');
    expect(lines.slice(-3)).toEqual(['', '  delay(500);   // 모든 불빛을 끈 채로 쉬기', '}']);
    expect(source(values).match(/delay\(/g)).toHaveLength(4);
    expect(source().match(/delay\(/g)).toHaveLength(3);
    expect(run(trafficPattern, values, 8100).at).toEqual([
      [0, 'r'],
      [3000, 'g'],
      [6000, 'y'],
      [7000, ''],
      [7500, 'r'],
    ]);
  });

  it('쉬는 시간이 없으면 마지막 불빛 다음에 바로 첫 불빛이 켜져요', () => {
    const { at } = run(trafficPattern, {}, 8100);
    expect(at.some(([, lit]) => lit === '')).toBe(false);
  });

  it('계획 주석이 고른 순서와 시간, 쉬는 시간을 따라가요', () => {
    const plan = (values: Values) => source(values).split('\n').slice(1, 3);
    expect(plan({ order: 'gyr', rest: 'on', restMs: 500 })).toEqual([
      '// 초록 3초 → 노랑 1초 → 빨강 3초',
      '// 모두 쉬는 시간: 0.5초',
    ]);
    expect(plan({ order: 'ygr', yellowMs: 2500 })).toEqual(['// 노랑 2.5초 → 초록 3초 → 빨강 3초', '// 모두 쉬는 시간: 없음']);
    // 쉬는 시간을 넣지 않으면 값이 남아 있어도 "없음"이에요.
    expect(plan({ rest: 'none', restMs: 2000 })[1]).toBe('// 모두 쉬는 시간: 없음');
  });

  it('계획 주석은 코드 창에 한 줄로 들어가는 길이예요', () => {
    // 코드 창은 한 줄에 43칸쯤 보여 줘요. 한글은 두 칸을 차지해요.
    const columns = (line: string) => [...line].reduce((sum, ch) => sum + (/[가-힣]/.test(ch) ? 2 : 1), 0);
    const longest = source({ redMs: 2500, greenMs: 1500, yellowMs: 500, rest: 'on', restMs: 2500 }).split('\n').slice(1, 3);
    for (const line of longest) expect(columns(line), line).toBeLessThanOrEqual(40);
  });

  it('순서와 쉬는 시간을 어떻게 골라도 자리표시자가 남지 않아요', () => {
    for (const option of order.options) {
      for (const rest of ['none', 'on']) expect(source({ order: option.value, rest })).not.toContain('{{');
    }
  });

  it('쉬는 시간 값은 "넣기"일 때만 보여요', () => {
    const restMs = trafficPattern.params.find((param) => param.key === 'restMs')!;
    expect(isVisible(restMs, { ...defaults(trafficPattern), rest: 'on' }, 'module')).toBe(true);
    expect(isVisible(restMs, defaults(trafficPattern), 'module')).toBe(false);
  });

  it('실행 중에 순서를 바꾸면 돌던 바퀴는 끝까지 돌고, 다음 바퀴부터 새 순서예요', () => {
    const { at } = run(trafficPattern, { redMs: 1000, greenMs: 1000, yellowMs: 1000 }, 6100, {
      change: (t) => (t === 500 ? { order: 'ygr' } : undefined),
    });
    expect(at).toEqual([
      [0, 'r'],
      [1000, 'g'],
      [2000, 'y'],
      // 둘째 바퀴: 노랑 → 초록 → 빨강. 앞 바퀴의 마지막도 노랑이라 꺼졌다가 바로 다시 켜져요.
      [4000, 'g'],
      [5000, 'r'],
      [6000, 'y'],
    ]);
  });

  it.each(order.options.map((option) => [option.label, option.value] as const))(
    '%s: 강조하는 줄이 모두 스케치에 있고, 기다리는 줄은 켜져 있는 불빛의 delay예요',
    (_label, value) => {
      const values = { ...defaults(trafficPattern), order: value, rest: 'on', redMs: 1500, greenMs: 1000, yellowMs: 500, restMs: 2000 };
      const lines = sketchLines(trafficPattern, values);
      const { rec } = run(trafficPattern, values, 5400);
      const nthLine = (snippet: string, nth: number) => lines.filter((line) => line.includes(snippet))[nth];
      for (const { snippet, nth } of rec.lines) expect(nthLine(snippet!, nth), `${snippet} #${nth}`).toBeDefined();
      const waits = rec.lines.filter(({ snippet }) => snippet === 'delay(').map(({ nth }) => nthLine('delay(', nth).trim());
      const ms = { r: 1500, g: 1000, y: 500 };
      expect(waits.slice(0, 4)).toEqual([
        ...lightsOf(value).map((light) => `delay(${ms[light]});`),
        'delay(2000);   // 모든 불빛을 끈 채로 쉬기',
      ]);
    },
  );

  it('앞 수업과 같은 회로예요', () => {
    for (const view of viewsOf(trafficPattern)) {
      expect(planWiring(trafficPattern.circuit, view)).toEqual(planWiring(trafficSequence.circuit, view));
    }
  });
});
