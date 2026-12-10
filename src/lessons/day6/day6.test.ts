import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkBreadboard } from '@/circuit/netlist';
import { planWiring } from '@/circuit/plan';
import { createRuntime } from '@/circuit/runtime';
import { recordIO } from '@/circuit/testing';
import type { CircuitView } from '@/circuit/types';
import { partsOf, stageViewOf, viewsOf, wiringOf } from '@/circuit/views';
import { routeParams } from '@/lib/controls';
import { progressOf } from '@/lib/progress';
import { serialBaud, sketchLines, sketchSource } from '@/lib/sketch';
import { lessons } from '../index';
import { defaults, holdKeys, type CircuitLesson, type Values } from '../types';
import { buttonModuleRead } from './button-module-read';
import { buttonToggleDebounce } from './button-toggle-debounce';
import { buttonToggleEdge } from './button-toggle-edge';
import { secondsText } from './circuit';
import { day6 } from './index';
import { millisElapsedTime } from './millis-elapsed-time';
import { millisIntervalBlink } from './millis-interval-blink';

const fixture = (file: string) =>
  readFileSync(fileURLToPath(new URL(`../__fixtures__/sketches/${file}`, import.meta.url)), 'utf8').replace(/\n$/, '');

/** 누르고 뗀 시각(ms) */
type Press = [down: number, up: number];

/** 0.3초마다 0.15초씩 n번 눌러요. */
const taps = (n: number, from = 100): Press[] => Array.from({ length: n }, (_, i) => [from + i * 300, from + i * 300 + 150]);

/**
 * 수업을 가상 시간으로 돌려요. 화면처럼 프레임(기본 16ms)마다 시계를 돌리고,
 * presses의 시각이 지난 첫 프레임에 버튼을 누르거나 떼요.
 */
function run(
  lesson: CircuitLesson,
  values: Values,
  ms: number,
  { view = 'module', presses = [], frame = 16 }: { view?: CircuitView; presses?: Press[]; frame?: number } = {},
) {
  const runtime = createRuntime(lesson, view, { setValue() {} });
  const rec = recordIO();
  let now: Values = { ...defaults(lesson), ...values };
  runtime.setValues(now);
  runtime.start(rec.io);
  /** [시각, 시리얼 줄] */
  const sent: [number, string][] = [];
  let seen = 0;
  for (let t = 0; t <= ms; t += frame) {
    const held = presses.some(([down, up]) => t >= down && t < up);
    if (holdKeys(lesson).length && now.pressed !== held) {
      now = { ...now, pressed: held };
      runtime.setValues(now, 'pressed');
    }
    runtime.update(t, t === 0 ? 0 : frame);
    for (; seen < rec.serial.length; seen++) sent.push([t, rec.serial[seen]]);
  }
  /** 빨간불에 쓴 값: true = HIGH */
  const red = rec.pins.filter((p) => p.name === 'D11').map((p) => p.level === 1);
  /** D7에서 읽은 값 */
  const button = rec.pins.filter((p) => p.name === 'D7').map((p) => p.level);
  return { runtime, rec, sent, red, button };
}

const pressCounts = (lines: string[]) => lines.filter((line) => line.startsWith('PRESS_COUNT:')).length;

describe('6일차 묶음', () => {
  it('원본의 단계 순서대로 수업 5개이고, 마지막은 선택 활동이에요', () => {
    expect(day6.day).toBe(6);
    expect(day6.title).toBe('버튼과 디바운싱');
    expect(day6.lessons.map((lesson) => [lesson.id, lesson.source?.step, Boolean(lesson.optional)])).toEqual([
      ['button-module-read', 'read', false],
      ['button-toggle-edge', 'edge', false],
      ['millis-elapsed-time', 'millis', false],
      ['button-toggle-debounce', 'debounce', false],
      ['millis-interval-blink', 'blink', true],
    ]);
  });

  it('6일차의 필수 수업은 4개예요: 선택 활동은 진도에 넣지 않아요', () => {
    expect(progressOf(day6.lessons, [], {}).total).toBe(4);
    expect(progressOf(lessons, ['millis-interval-blink'], {}).done).toBe(0);
  });

  it('스케치가 원본과 같아요', () => {
    const pairs = [
      [buttonModuleRead, 'button_module_read.ino'],
      [buttonToggleEdge, 'button_toggle_edge.ino'],
      [millisElapsedTime, 'millis_elapsed_time.ino'],
      [buttonToggleDebounce, 'button_toggle_debounce.ino'],
      [millisIntervalBlink, 'millis_interval_blink.ino'],
    ] as const;
    for (const [lesson, file] of pairs) expect(sketchSource(lesson, defaults(lesson)), file).toBe(fixture(file));
  });

  it('시리얼 모니터의 속도: 경과 시간 수업만 9600, 나머지는 115200', () => {
    for (const lesson of day6.lessons) {
      expect(serialBaud(sketchSource(lesson, defaults(lesson))), lesson.id).toBe(lesson === millisElapsedTime ? 9600 : 115200);
    }
  });

  it('버튼은 누르는 단추와 접점 튐을 버튼의 조작 카드에 놓아요', () => {
    for (const lesson of [buttonToggleEdge, buttonToggleDebounce]) {
      for (const view of viewsOf(lesson)) {
        const ids = partsOf(lesson, view).map((part) => part.id);
        const controls = routeParams(lesson, defaults(lesson), view, ids);
        // 버튼만 조작하는 값이 먼저, 버튼과 짝인 스케치 값(눌림값, 디바운싱 시간)이 뒤에 와요.
        const card = controls.byPart.button.map((p) => p.key);
        expect(card.slice(0, 2)).toEqual(['pressed', 'bounceMs']);
        expect(card.slice(2)).toEqual(lesson === buttonToggleEdge ? ['pressedLevel'] : ['pressedLevel', 'debounceMs']);
        expect(controls.sketch.map((p) => p.key)).not.toContain('pressed');
        expect(controls.sketch.map((p) => p.key)).toEqual(card.slice(2));
      }
    }
    // 첫 수업의 버튼은 튀지 않아요.
    expect(buttonModuleRead.params.map((p) => p.key)).toEqual(['pressed', 'intervalMs']);
  });

  it('누르는 값은 저장하지 않는 값이에요', () => {
    for (const lesson of [buttonModuleRead, buttonToggleEdge, buttonToggleDebounce]) expect(holdKeys(lesson)).toEqual(['pressed']);
    for (const lesson of [millisElapsedTime, millisIntervalBlink]) expect(holdKeys(lesson)).toEqual([]);
  });
});

describe('버튼 회로', () => {
  const wires = (lesson: CircuitLesson, view: CircuitView) =>
    planWiring(lesson.circuit, view).wires.map((w) => `${w.pin} → ${w.to}`);

  it('모듈 보기: 버튼 모듈의 VCC, GND, S', () => {
    expect(wires(buttonModuleRead, 'module')).toEqual(['5V → 버튼 VCC', 'GND.2 → 버튼 GND', 'D7 → 버튼 S']);
  });

  it('브레드보드 보기: 택트 스위치와 10kΩ 저항, 점퍼선은 5V, D7, GND 레일', () => {
    const plan = planWiring(buttonModuleRead.circuit, 'breadboard');
    expect(plan.wires.map((w) => [w.pin, w.to])).toEqual([
      ['5V', '택트 스위치의 왼쪽 아래 다리'],
      ['D7', '스위치의 오른쪽 위 다리와 저항이 만나는 칸'],
      ['GND.1', 'GND 레일 (−)'],
    ]);
    const { legs } = buttonModuleRead.circuit.button.footprint('breadboard');
    expect(legs.map((leg) => leg.part)).toEqual(['택트 스위치', '10kΩ 저항']);
    expect(checkBreadboard(buttonModuleRead.circuit)).toEqual([]);
  });

  it('빨간불과 함께: 모듈 보기는 점퍼선 5개, 브레드보드는 GND 레일을 함께 써서 4개', () => {
    for (const lesson of [buttonToggleEdge, buttonToggleDebounce]) {
      expect(wires(lesson, 'module').sort()).toEqual(
        ['5V → 버튼 VCC', 'D11 → 신호등 R', 'D7 → 버튼 S', 'GND.1 → 신호등 GND', 'GND.2 → 버튼 GND'].sort(),
      );
      const board = planWiring(lesson.circuit, 'breadboard').wires;
      expect(board.map((w) => w.pin).sort()).toEqual(['5V', 'D11', 'D7', 'GND.1']);
      expect(board.filter((w) => w.pin.startsWith('GND'))).toHaveLength(1);
      expect(checkBreadboard(lesson.circuit)).toEqual([]);
    }
  });

  it('버튼의 신호선은 파랑이에요', () => {
    for (const view of ['module', 'breadboard'] as const) {
      expect(planWiring(buttonToggleEdge.circuit, view).wires.find((w) => w.pin === 'D7')!.colorName).toBe('파랑');
    }
  });

  it('버튼 카드: 모듈 보기는 버튼 모듈, 브레드보드 보기는 택트 스위치와 저항', () => {
    const card = (view: CircuitView) => partsOf(buttonModuleRead, view).find((part) => part.id === 'button')!;
    expect([card('module').name, card('module').icon]).toEqual(['버튼 모듈', 'button']);
    expect([card('breadboard').name, card('breadboard').icon]).toEqual(['택트 스위치와 저항', 'button']);
  });

  it('경과 시간 수업은 보드만 써요: 보기 전환, 배선 카드, L LED 카드가 없어요', () => {
    expect(viewsOf(millisElapsedTime)).toEqual(['module']);
    expect(wiringOf(millisElapsedTime, 'module')).toBeUndefined();
    expect(stageViewOf(millisElapsedTime, 'module')).toBe('board');
    expect(partsOf(millisElapsedTime, 'module').map((part) => part.id)).toEqual(['board']);
  });

  it('선택 활동은 빨간불 하나예요', () => {
    expect(wires(millisIntervalBlink, 'module')).toEqual(['D11 → 신호등 R', 'GND.1 → 신호등 GND']);
    expect(checkBreadboard(millisIntervalBlink.circuit)).toEqual([]);
  });
});

describe('button-module-read', () => {
  it('누르지 않았을 때: 0.1초마다 button:0, D7은 LOW', () => {
    const { sent, button } = run(buttonModuleRead, {}, 450, { frame: 5 });
    expect(sent).toEqual([
      [0, 'button:0'],
      [100, 'button:0'],
      [200, 'button:0'],
      [300, 'button:0'],
      [400, 'button:0'],
    ]);
    expect(new Set(button)).toEqual(new Set([0]));
  });

  it('누르고 있는 동안 button:1, 떼면 다시 button:0', () => {
    const { rec, button } = run(buttonModuleRead, {}, 1000, { presses: [[250, 650]] });
    // 0.1초마다 읽어요: 0~200ms는 떼어 있고, 300~600ms는 누르고 있고, 700ms부터 다시 떼어 있어요.
    expect(rec.serial).toEqual(['button:0', 'button:0', 'button:0', 'button:1', 'button:1', 'button:1', 'button:1', 'button:0', 'button:0', 'button:0']);
    expect(button).toContain(1);
  });

  it('읽는 간격을 바꾸면 스케치와 속도가 따라가요', () => {
    expect(sketchLines(buttonModuleRead, { ...defaults(buttonModuleRead), intervalMs: 500 })).toContain('  delay(500);');
    const { sent } = run(buttonModuleRead, { intervalMs: 500 }, 1100, { frame: 5 });
    expect(sent.map(([t]) => t)).toEqual([0, 500, 1000]);
  });

  it('두 보기의 동작이 같아요', () => {
    const presses: Press[] = [[150, 420]];
    const module = run(buttonModuleRead, {}, 800, { presses }).rec.serial;
    expect(run(buttonModuleRead, {}, 800, { presses, view: 'breadboard' }).rec.serial).toEqual(module);
  });
});

describe('button-toggle-edge', () => {
  it('튀지 않는 버튼: 한 번 눌렀다 떼면 PRESS_COUNT:1과 LED:ON이 한 번', () => {
    const { rec, red } = run(buttonToggleEdge, { bounceMs: 0 }, 600, { presses: taps(1) });
    expect(rec.serial).toEqual(['PRESS_COUNT:1', 'LED:ON']);
    expect(red).toEqual([false, true]);
  });

  it('튀지 않는 버튼을 세 번: 켜고, 끄고, 켜요', () => {
    const { rec, red } = run(buttonToggleEdge, { bounceMs: 0 }, 1200, { presses: taps(3) });
    expect(rec.serial).toEqual(['PRESS_COUNT:1', 'LED:ON', 'PRESS_COUNT:2', 'LED:OFF', 'PRESS_COUNT:3', 'LED:ON']);
    expect(red.at(-1)).toBe(true);
  });

  it('접점이 튀는 버튼(기본값): 누른 횟수보다 많이 세요', () => {
    const { rec } = run(buttonToggleEdge, {}, 3200, { presses: taps(10) });
    expect(pressCounts(rec.serial)).toBeGreaterThan(10);
  });

  it('길게 누르고 있어도 더 세지 않아요', () => {
    const { sent } = run(buttonToggleEdge, {}, 2600, { presses: [[100, 2100]] });
    // 누른 직후 접점이 튀는 동안(8ms 안)만 세고, 그 뒤 2초 동안은 세지 않아요.
    const late = sent.filter(([t, line]) => t > 200 && t < 2100 && line.startsWith('PRESS_COUNT'));
    expect(late).toEqual([]);
    expect(sent.some(([t, line]) => t < 200 && line === 'PRESS_COUNT:1')).toBe(true);
  });

  it('PRESSED를 LOW로 맞추면 누를 때가 아니라 뗄 때 바뀌어요', () => {
    expect(sketchLines(buttonToggleEdge, { ...defaults(buttonToggleEdge), pressedLevel: 'LOW' })).toContain(
      'const int PRESSED = LOW;',
    );
    const { sent } = run(buttonToggleEdge, { bounceMs: 0, pressedLevel: 'LOW' }, 800, { presses: [[200, 500]] });
    expect(sent.map(([, line]) => line)).toEqual(['PRESS_COUNT:1', 'LED:ON']);
    expect(sent[0][0]).toBeGreaterThanOrEqual(500);
  });

  it('실행 줄: 평소에는 마지막 줄, 누른 순간에는 안쪽 줄을 지나가요', () => {
    // 줄은 120ms씩 차례로 보여 줘서, 누른 순간의 줄은 조금 늦게 보여요.
    const { rec } = run(buttonToggleEdge, { bounceMs: 0 }, 3000, { presses: [[300, 500]] });
    const shown = rec.lines.map((line) => line.snippet);
    expect(shown).toContain('lastButtonState = currentButtonState');
    for (const snippet of ['pressCount++', 'ledState = !ledState', 'Serial.println(pressCount)', 'digitalWrite(ledPin, HIGH)']) {
      expect(shown, snippet).toContain(snippet);
    }
    const lines = sketchLines(buttonToggleEdge, defaults(buttonToggleEdge));
    for (const { snippet, nth } of rec.lines) {
      if (snippet) expect(lines.filter((line) => line.includes(snippet)).length, `${snippet}#${nth}`).toBeGreaterThan(nth);
    }
  });
});

describe('millis-elapsed-time', () => {
  it('0.1초마다 경과 시간을 보내고, 1초가 지나면 알린 뒤 다시 세요', () => {
    const { rec } = run(millisElapsedTime, {}, 1250, { frame: 5 });
    expect(rec.serial).toEqual([
      '경과 시간: 0',
      '경과 시간: 100',
      '경과 시간: 200',
      '경과 시간: 300',
      '경과 시간: 400',
      '경과 시간: 500',
      '경과 시간: 600',
      '경과 시간: 700',
      '경과 시간: 800',
      '경과 시간: 900',
      '경과 시간: 1000',
      '1초가 지났습니다.',
      '경과 시간: 100',
      '경과 시간: 200',
    ]);
  });

  it('간격을 바꾸면 스케치와 알림 글이 따라가요', () => {
    const lines = sketchLines(millisElapsedTime, { ...defaults(millisElapsedTime), interval: 500 });
    expect(lines).toContain('const unsigned long interval = 500;');
    expect(lines).toContain('    Serial.println("0.5초가 지났습니다.");');
    const { rec } = run(millisElapsedTime, { interval: 500 }, 650, { frame: 5 });
    expect(rec.serial.slice(5)).toEqual(['경과 시간: 500', '0.5초가 지났습니다.', '경과 시간: 100']);
  });

  it('시간의 글: 1000 → 1초, 1500 → 1.5초, 2000 → 2초', () => {
    expect([1000, 1500, 2000, 500].map(secondsText)).toEqual(['1초', '1.5초', '2초', '0.5초']);
  });
});

describe('button-toggle-debounce', () => {
  it('접점이 튀어도(기본값) 세 번 누르면 LED:ON, LED:OFF, LED:ON이 한 번씩', () => {
    const { rec, red } = run(buttonToggleDebounce, {}, 1200, { presses: taps(3) });
    expect(rec.serial).toEqual(['LED:ON', 'LED:OFF', 'LED:ON']);
    expect(red).toEqual([false, true, false, true]);
  });

  it('여러 번 눌러도 누른 만큼만 바뀌어요', () => {
    const { rec } = run(buttonToggleDebounce, {}, 3200, { presses: taps(10) });
    expect(rec.serial).toHaveLength(10);
  });

  it('길게 누르고 있어도 한 번만 바뀌어요', () => {
    const { rec } = run(buttonToggleDebounce, {}, 2600, { presses: [[100, 2100]] });
    expect(rec.serial).toEqual(['LED:ON']);
  });

  it('누른 뒤 디바운싱 시간이 지나야 바뀌어요', () => {
    // 96ms 프레임에 누르면, 코드는 직전 프레임(92ms)까지 실행돼 있어서 92ms에 누른 것으로 쳐요.
    const { sent } = run(buttonToggleDebounce, { bounceMs: 0 }, 400, { presses: [[96, 300]], frame: 4 });
    expect(sent).toHaveLength(1);
    expect(sent[0][0]).toBeGreaterThanOrEqual(92 + 30);
    expect(sent[0][0]).toBeLessThanOrEqual(92 + 30 + 4);
    const late = run(buttonToggleDebounce, { bounceMs: 0, debounceMs: 80 }, 400, { presses: [[96, 300]], frame: 4 }).sent;
    expect(late[0][0]).toBeGreaterThanOrEqual(92 + 80);
  });

  it('디바운싱 시간이 0이면 디바운싱 전 스케치처럼 여러 번 바뀌는 때가 있어요', () => {
    expect(sketchLines(buttonToggleDebounce, { ...defaults(buttonToggleDebounce), debounceMs: 0 })).toContain(
      'const unsigned long debounceTime = 0;',
    );
    const { rec } = run(buttonToggleDebounce, { debounceMs: 0 }, 3200, { presses: taps(10) });
    expect(rec.serial.length).toBeGreaterThan(10);
  });

  it('두 보기의 동작이 같아요', () => {
    const presses = taps(4);
    const module = run(buttonToggleDebounce, {}, 1500, { presses });
    const board = run(buttonToggleDebounce, {}, 1500, { presses, view: 'breadboard' });
    expect(board.rec.serial).toEqual(module.rec.serial);
    expect(board.red).toEqual(module.red);
  });

  it('PRESSED를 LOW로 맞추면 뗄 때 바뀌어요', () => {
    const { sent } = run(buttonToggleDebounce, { pressedLevel: 'LOW' }, 800, { presses: [[200, 500]] });
    expect(sent.map(([, line]) => line)).toEqual(['LED:ON']);
    expect(sent[0][0]).toBeGreaterThanOrEqual(530);
  });

  it('실행 줄이 스케치에 있고, 확정한 순간의 줄을 지나가요', () => {
    const { rec } = run(buttonToggleDebounce, {}, 3000, { presses: [[300, 500]] });
    const shown = rec.lines.map((line) => line.snippet);
    for (const snippet of ['lastChangeTime = currentTime', 'buttonState = currentReading', 'ledState = !ledState', 'Serial.println("LED:ON")']) {
      expect(shown, snippet).toContain(snippet);
    }
    const lines = sketchLines(buttonToggleDebounce, defaults(buttonToggleDebounce));
    for (const { snippet, nth } of rec.lines) {
      if (snippet) expect(lines.filter((line) => line.includes(snippet)).length, `${snippet}#${nth}`).toBeGreaterThan(nth);
    }
  });

  it('다시 실행하면 처음부터예요: 불이 꺼진 채로 시작해요', () => {
    const { runtime, rec } = run(buttonToggleDebounce, {}, 600, { presses: taps(1) });
    expect(rec.serial).toEqual(['LED:ON']);
    runtime.stop();
    const again = recordIO();
    runtime.start(again.io);
    runtime.update(0, 0);
    runtime.update(16, 16);
    expect(again.pins.filter((p) => p.name === 'D11').map((p) => p.level)).toEqual([0]);
  });
});

describe('millis-interval-blink', () => {
  it('1초 뒤에 LED:ON, 2초 뒤에 LED:OFF', () => {
    const { sent, red } = run(millisIntervalBlink, {}, 3100, { frame: 5 });
    expect(sent).toEqual([
      [1000, 'LED:ON'],
      [2000, 'LED:OFF'],
      [3000, 'LED:ON'],
    ]);
    expect(red).toEqual([false, true, false, true]);
  });

  it('간격을 500으로 바꾸면 스케치와 주석이 바뀌고 0.5초마다 바뀌어요', () => {
    const lines = sketchLines(millisIntervalBlink, { ...defaults(millisIntervalBlink), interval: 500 });
    expect(lines).toContain('const unsigned long interval = 500;');
    expect(lines).toContain('// LED 상태를 바꿀 시간 간격: 500ms = 0.5초');
    expect(lines).toContain('// delay()를 사용하지 않고 0.5초마다 LED 상태를 바꿉니다.');
    const { sent } = run(millisIntervalBlink, { interval: 500 }, 1600, { frame: 5 });
    expect(sent.map(([t]) => t)).toEqual([500, 1000, 1500]);
  });

  it('실행 중에 간격을 바꾸면 다음 판단부터 새 간격이에요', () => {
    const runtime = createRuntime(millisIntervalBlink, 'module', { setValue() {} });
    const rec = recordIO();
    runtime.setValues(defaults(millisIntervalBlink));
    runtime.start(rec.io);
    const at: number[] = [];
    for (let t = 0; t <= 2000; t += 5) {
      if (t === 1200) runtime.setValues({ ...defaults(millisIntervalBlink), interval: 300 }, 'interval');
      const before = rec.serial.length;
      runtime.update(t, t ? 5 : 0);
      if (rec.serial.length > before) at.push(t);
    }
    expect(at).toEqual([1000, 1300, 1600, 1900]);
  });
});
