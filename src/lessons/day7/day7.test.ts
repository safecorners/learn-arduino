import { describe, expect, it } from 'vitest';
import { planWiring } from '@/circuit/plan';
import { createRuntime } from '@/circuit/runtime';
import { recordIO } from '@/circuit/testing';
import type { CircuitView } from '@/circuit/types';
import { hasSound, partsOf, stageViewOf, viewsOf } from '@/circuit/views';
import { routeParams } from '@/lib/controls';
import { progressOf } from '@/lib/progress';
import { serialBaud, sketchSource } from '@/lib/sketch';
import { lessons } from '../index';
import { defaults, type CircuitLesson, type Values } from '../types';
import { activeBuzzer } from './active-buzzer';
import { DISTANCE_LOG, readDistance } from './circuit';
import { day7 } from './index';
import { parkingAlarm, tooClose } from './parking-alarm';
import { sonarLesson } from './sonar';

/** 그 시각부터 바꿀 실험 값 */
type Change = [at: number, values: Values];

/**
 * 수업을 가상 시간으로 돌려요. 화면처럼 프레임(16ms)마다 시계를 돌리고,
 * changes의 시각이 지난 첫 프레임에 실험 값을 바꿔요.
 */
function run(lesson: CircuitLesson, values: Values, ms: number, { view = 'module', changes = [] }: { view?: CircuitView; changes?: Change[] } = {}) {
  const runtime = createRuntime(lesson, view, { setValue() {} });
  const rec = recordIO();
  let now: Values = { ...defaults(lesson), ...values };
  runtime.setValues(now);
  runtime.start(rec.io);
  /** [시각, 시리얼 줄] */
  const sent: [number, string][] = [];
  /** [시각, 소리가 나는지] */
  const sound: [number, boolean][] = [];
  let seenSerial = 0;
  let seenTone = 0;
  const pending = [...changes];
  const frame = 16;
  for (let t = 0; t <= ms; t += frame) {
    while (pending.length && pending[0][0] <= t) {
      now = { ...now, ...pending.shift()![1] };
      runtime.setValues(now);
    }
    runtime.update(t, t === 0 ? 0 : frame);
    for (; seenSerial < rec.serial.length; seenSerial++) sent.push([t, rec.serial[seenSerial]]);
    for (; seenTone < rec.tones.length; seenTone++) sound.push([t, rec.tones[seenTone].on]);
  }
  /** 소리가 난 시간(ms)을 차례로: 켠 때부터 끈 때까지 */
  const beeps: number[] = [];
  /** 소리가 그친 시간(ms)을 차례로 */
  const rests: number[] = [];
  for (let i = 1; i < sound.length; i++) {
    const span = sound[i][0] - sound[i - 1][0];
    (sound[i - 1][1] ? beeps : rests).push(span);
  }
  const lines = sent.map(([, line]) => line);
  return { runtime, rec, sent, lines, sound, beeps, rests };
}

describe('7일차 묶음', () => {
  it('원본의 필수 단계 순서대로 수업 3개예요', () => {
    expect(day7.day).toBe(7);
    expect(day7.title).toBe('초음파 센서와 부저');
    expect(day7.lessons.map((lesson) => [lesson.id, lesson.source?.step, lesson.source?.file])).toEqual([
      ['sonar', 'distance', 'sonar.ino'],
      ['active-buzzer', 'sound', 'active_buzzer.ino'],
      ['parking-alarm', 'alarm', 'parking_alarm.ino'],
    ]);
  });

  it('진도의 전체 수가 21이에요', () => {
    expect(progressOf(lessons, [], {}).total).toBe(21);
    expect(progressOf(day7.lessons, [], {}).total).toBe(3);
  });

  it('6일차 마지막 수업의 다음은 7일차의 첫 수업이에요', () => {
    const i = lessons.findIndex((lesson) => lesson.id === 'millis-interval-blink');
    expect(lessons[i + 1].id).toBe('sonar');
  });

  it('초음파 센서를 쓰는 수업은 시리얼 모니터가 115200 baud예요', () => {
    expect(serialBaud(sketchSource(sonarLesson, defaults(sonarLesson)))).toBe(115200);
    expect(serialBaud(sketchSource(parkingAlarm, defaults(parkingAlarm)))).toBe(115200);
  });

  it('부저가 있는 수업에만 소리 단추가 보여요', () => {
    expect(day7.lessons.map(hasSound)).toEqual([false, true, true]);
    expect(lessons.filter(hasSound).map((lesson) => lesson.id)).toEqual(['active-buzzer', 'parking-alarm']);
  });
});

describe('sonar: 초음파 센서로 거리 재기', () => {
  it('0.2초마다 거리를 보내요: 20°C의 30cm는 29.6~29.8', () => {
    const { sent } = run(sonarLesson, { distance: 30 }, 2000);
    const values = sent.map(([, line]) => readDistance(line));
    expect(values.length).toBeGreaterThanOrEqual(9);
    for (const value of values) expect(value).toBeGreaterThanOrEqual(29.6), expect(value).toBeLessThanOrEqual(29.8);
    // 한 번 재는 데 200ms + 왕복 1.7ms
    const gaps = sent.slice(1).map(([t], i) => t - sent[i][0]);
    for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(192), expect(gap).toBeLessThanOrEqual(224);
  });

  it('책을 치우면 NO_ECHO를 보내고, pulseIn이 30ms를 더 기다려요', () => {
    const { sent } = run(sonarLesson, { target: 'none' }, 2400);
    expect(new Set(sent.map(([, line]) => line))).toEqual(new Set(['NO_ECHO']));
    // 230ms마다: 30ms(응답 없음) + 200ms
    expect(sent.length).toBeLessThanOrEqual(11);
    expect(sent.length).toBeGreaterThanOrEqual(9);
  });

  it('비스듬한 책도 응답이 없어요. 다시 마주 보게 하면 거리가 나와요', () => {
    const { lines } = run(sonarLesson, { target: 'tilted' }, 1000, { changes: [[500, { target: 'face' }]] });
    expect(lines[0]).toBe('NO_ECHO');
    expect(readDistance(lines.at(-1)!)).toBeCloseTo(19.8, 0);
  });

  it('추운 날(0°C)에는 더 멀게 읽혀요', () => {
    const { lines } = run(sonarLesson, { distance: 30, temperature: 0 }, 600);
    for (const line of lines) expect(readDistance(line)).toBeGreaterThanOrEqual(30.7);
  });

  it('측정 기록: 마주 본 책이 10, 20, 30cm에 있을 때만 그 줄에 넣어요', () => {
    expect(DISTANCE_LOG.rows.map((row) => row.id)).toEqual(['10', '20', '30']);
    expect(DISTANCE_LOG.row({ distance: 20, target: 'face' })).toBe('20');
    expect(DISTANCE_LOG.row({ distance: 21, target: 'face' })).toBeNull();
    expect(DISTANCE_LOG.row({ distance: 20, target: 'none' })).toBeNull();
    expect(readDistance('distance:9.9')).toBe(9.9);
    expect(readDistance('NO_ECHO')).toBeNull();
  });

  it('실행 줄이 Trig 펄스, pulseIn, 계산, 출력, delay를 지나요', () => {
    const { rec } = run(sonarLesson, {}, 600);
    const shown = new Set(rec.lines.map((line) => line.snippet));
    for (const snippet of ['delayMicroseconds(10)', 'pulseIn(echoPin, HIGH, 30000UL)', 'Serial.println(distance, 1)', 'delay(']) {
      expect(shown, snippet).toContain(snippet);
    }
  });

  it('두 보기 모두 센서만 있고, 거리와 책과 온도는 센서의 조작 카드에 놓여요', () => {
    for (const view of viewsOf(sonarLesson)) {
      expect(partsOf(sonarLesson, view).map((part) => part.id)).toContain('sonar');
    }
    const routed = routeParams(sonarLesson, defaults(sonarLesson), 'module', ['board', 'sonar']);
    expect(routed.byPart.sonar.map((param) => param.key)).toEqual(['distance', 'target', 'temperature']);
    expect(routed.sketch.map((param) => param.key)).toEqual(['intervalMs']);
    expect(stageViewOf(sonarLesson, 'module')).toBe('direct');
  });
});

describe('active-buzzer: 능동부저로 신호 보내기', () => {
  it('0.3초 울리고 0.7초 쉬기를 되풀이해요', () => {
    const { beeps, rests, rec } = run(activeBuzzer, {}, 4000);
    expect(beeps.length).toBeGreaterThanOrEqual(3);
    for (const ms of beeps) expect(Math.abs(ms - 300)).toBeLessThanOrEqual(16);
    for (const ms of rests) expect(Math.abs(ms - 700)).toBeLessThanOrEqual(16);
    // 실행 기록에 핀이 바뀐 것이 남아요.
    expect(rec.logs).toContain('buzzerPin(6) → HIGH');
    expect(rec.logs).toContain('buzzerPin(6) → LOW');
  });

  it('울리는 시간을 바꾸면 그만큼 울려요', () => {
    const { beeps, rests } = run(activeBuzzer, { soundTime: 100 }, 3000);
    for (const ms of beeps) expect(Math.abs(ms - 100)).toBeLessThanOrEqual(16);
    for (const ms of rests) expect(Math.abs(ms - 700)).toBeLessThanOrEqual(16);
  });

  it('LOW일 때 울리는 모듈은 쉬는 시간에 울려요. BUZZER_ON을 LOW로 바꾸면 맞아요', () => {
    const wrong = run(activeBuzzer, { buzzerActive: 'low' }, 4000);
    for (const ms of wrong.beeps.slice(1)) expect(Math.abs(ms - 700)).toBeLessThanOrEqual(16);
    const right = run(activeBuzzer, { buzzerActive: 'low', buzzerOn: 'LOW' }, 4000);
    for (const ms of right.beeps) expect(Math.abs(ms - 300)).toBeLessThanOrEqual(16);
  });

  it('BUZZER_ON을 바꾸면 BUZZER_OFF가 반대로 따라 바뀌어요', () => {
    const code = sketchSource(activeBuzzer, { ...defaults(activeBuzzer), buzzerOn: 'LOW' });
    expect(code).toContain('const int BUZZER_ON = LOW;');
    expect(code).toContain('const int BUZZER_OFF = HIGH;');
  });

  it('pinMode 전에 BUZZER_OFF를 쓰므로 시작할 때 잠깐 울리지 않아요 (LOW에 울리는 모듈도)', () => {
    const { sound } = run(activeBuzzer, { buzzerActive: 'low', buzzerOn: 'LOW' }, 100);
    expect(sound[0]).toEqual([0, true]); // 첫 소리는 loop()가 켠 것이에요.
    expect(sound.filter(([, on]) => on)).toHaveLength(1);
  });

  it('브레드보드 보기의 낱개 부저는 HIGH에 울려요', () => {
    const { beeps } = run(activeBuzzer, { buzzerActive: 'low' }, 3000, { view: 'breadboard' });
    for (const ms of beeps) expect(Math.abs(ms - 300)).toBeLessThanOrEqual(16);
  });

  it('켜짐 신호는 모듈 보기에서만 부저의 조작 카드에 놓여요', () => {
    const module = routeParams(activeBuzzer, defaults(activeBuzzer), 'module', ['board', 'buzzer']);
    expect(module.byPart.buzzer.map((param) => param.key)).toEqual(['buzzerActive']);
    expect(module.sketch.map((param) => param.key)).toEqual(['buzzerOn', 'soundTime', 'pauseTime']);
    const breadboard = routeParams(activeBuzzer, defaults(activeBuzzer), 'breadboard', ['board', 'breadboard', 'buzzer']);
    expect(breadboard.byPart.buzzer ?? []).toEqual([]);
  });
});

describe('parking-alarm: 나만의 후방감지기', () => {
  it('기준 거리보다 가까우면 울리고, 멀어지면 그쳐요', () => {
    const { sound, lines } = run(parkingAlarm, { distance: 20 }, 2000, { changes: [[1000, { distance: 40 }]] });
    expect(sound[0][1]).toBe(true);
    expect(sound.at(-1)![1]).toBe(false);
    expect(sound.at(-1)![0]).toBeGreaterThanOrEqual(1000);
    expect(readDistance(lines[0])).toBeCloseTo(19.8, 0);
  });

  it('30cm는 29.7cm쯤으로 읽혀서 기준 30보다 작아 울려요', () => {
    const { sound } = run(parkingAlarm, { distance: 30 }, 600);
    expect(sound.at(-1)![1]).toBe(true);
    const far = run(parkingAlarm, { distance: 31 }, 600);
    expect(far.sound.filter(([, on]) => on)).toHaveLength(0);
  });

  it('조건식: <는 경계를 넣지 않고, <=는 넣어요', () => {
    expect(tooClose({ alarmDistance: 30, compare: 'lt' }, 30)).toBe(false);
    expect(tooClose({ alarmDistance: 30, compare: 'le' }, 30)).toBe(true);
    expect(sketchSource(parkingAlarm, { ...defaults(parkingAlarm), compare: 'le' })).toContain('if (distance <= alarmDistance) {');
  });

  it('응답이 없으면 부저를 끄고 NO_ECHO를 보내요', () => {
    const { sound, lines, rec } = run(parkingAlarm, { distance: 20 }, 1500, { changes: [[700, { target: 'none' }]] });
    expect(sound.at(-1)![1]).toBe(false);
    expect(lines.at(-1)).toBe('NO_ECHO');
    expect(rec.lines.map((line) => line.snippet)).toContain('return;');
  });

  it('두 보기의 동작이 같아요', () => {
    const changes: Change[] = [[500, { distance: 45 }], [1100, { distance: 12 }]];
    const module = run(parkingAlarm, { distance: 25 }, 1800, { changes });
    const breadboard = run(parkingAlarm, { distance: 25 }, 1800, { view: 'breadboard', changes });
    expect(breadboard.lines).toEqual(module.lines);
    expect(breadboard.sound).toEqual(module.sound);
  });

  it('모듈 보기는 브레드보드의 전원 레일을 쓰고, 브레드보드 보기는 쓰지 않아요', () => {
    expect(stageViewOf(parkingAlarm, 'module')).toBe('bench');
    expect(stageViewOf(parkingAlarm, 'breadboard')).toBe('bench');
    const module = planWiring(parkingAlarm.circuit, 'module');
    expect(module.wires).toHaveLength(9);
    expect(module.wires.filter((wire) => wire.source).map((wire) => [wire.lead, wire.source])).toEqual([
      ['sonar.vcc', '+ 레일'],
      ['sonar.gnd', '− 레일'],
      ['buzzer.vcc', '+ 레일'],
      ['buzzer.gnd', '− 레일'],
    ]);
    // 레일로 가는 선은 브레드보드의 조작 카드에 나와요.
    expect(module.wires.filter((wire) => wire.part === 'breadboard').map((wire) => wire.lead)).toEqual(['rail.vcc', 'rail.gnd']);
    expect(partsOf(parkingAlarm, 'module').map((part) => part.id)).toEqual(['board', 'breadboard', 'sonar', 'buzzer']);
    const breadboard = planWiring(parkingAlarm.circuit, 'breadboard');
    expect(breadboard.wires.map((wire) => wire.pin)).toEqual(['5V', 'D2', 'D3', 'GND.1', 'D6', 'GND.2']);
  });
});
