import { describe, expect, it } from 'vitest';
import { planWiring } from '@/circuit/plan';
import { createRuntime } from '@/circuit/runtime';
import { fakeDevice, recordIO } from '@/circuit/testing';
import type { CircuitView } from '@/circuit/types';
import { hasSound, partsOf, stageViewOf, viewsOf } from '@/circuit/views';
import { resetValues, routeParams } from '@/lib/controls';
import { progressOf } from '@/lib/progress';
import { serialBaud, sketchSource } from '@/lib/sketch';
import { lessons } from '../index';
import { defaults, type CircuitLesson, type Values } from '../types';
import { checkBreadboard } from '@/circuit/netlist';
import { describePin } from '@/lib/pin-state';
import { activeBuzzer } from './active-buzzer';
import { angleFor, lightServoMap } from './light-servo-map';
import { arduinoMap } from './servo-circuit';
import { servoGate, shouldOpen } from './servo-gate';
import { servoTest } from './servo-test';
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
  /** [시각, 핀 상태] */
  const pinAt: [number, { name: string; level: number; mode: string }][] = [];
  let seenSerial = 0;
  let seenTone = 0;
  let seenPin = 0;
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
    for (; seenPin < rec.pins.length; seenPin++) pinAt.push([t, rec.pins[seenPin]]);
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
  /** 서보에 보낸 각도: [시각, 각도]. 같은 시각에 여러 번 보냈으면 마지막 것만 남겨요. */
  const angles: [number, number][] = [];
  for (const [t, pin] of pinAt) {
    if (pin.mode !== 'servo') continue;
    const deg = Math.round(pin.level * 180);
    if (angles.at(-1)?.[0] === t) angles.pop();
    if (angles.at(-1)?.[1] !== deg) angles.push([t, deg]);
  }
  return { runtime, rec, sent, lines, sound, beeps, rests, angles };
}

describe('7일차 묶음', () => {
  it('원본의 단계 순서대로 필수 수업 3개 뒤에 선택 수업(서보) 3개예요', () => {
    expect(day7.day).toBe(7);
    expect(day7.title).toBe('초음파 센서와 부저');
    expect(day7.lessons.map((lesson) => [lesson.id, lesson.source?.step, lesson.source?.file, Boolean(lesson.optional)])).toEqual([
      ['sonar', 'distance', 'sonar.ino', false],
      ['active-buzzer', 'sound', 'active_buzzer.ino', false],
      ['parking-alarm', 'alarm', 'parking_alarm.ino', false],
      ['servo', 'servo', 'servo_test.ino', true],
      ['light-servo-map', 'servo', 'light_servo_map.ino', true],
      ['servo-gate', 'servo', 'servo_gate.ino', true],
    ]);
  });

  it('7일차의 진도는 필수 수업 셋이에요 (서보 수업은 선택)', () => {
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
    expect(day7.lessons.map(hasSound)).toEqual([false, true, true, false, false, false]);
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

  it('두 보기 모두 센서만 있고, 거리와 책과 온도는 센서의 조작 카드에, 측정 간격은 스케치 값과 센서의 카드에 놓여요', () => {
    for (const view of viewsOf(sonarLesson)) {
      expect(partsOf(sonarLesson, view).map((part) => part.id)).toContain('sonar');
    }
    const routed = routeParams(sonarLesson, defaults(sonarLesson), 'module', ['board', 'sonar']);
    expect(routed.byPart.sonar.map((param) => param.key)).toEqual(['distance', 'target', 'temperature', 'intervalMs']);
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

  it('모듈의 켜짐 신호는 모듈 보기에서만 부저의 조작 카드에 놓이고, 스케치의 세 값은 두 보기 모두 카드에도 있어요', () => {
    const module = routeParams(activeBuzzer, defaults(activeBuzzer), 'module', ['board', 'buzzer']);
    expect(module.byPart.buzzer.map((param) => param.key)).toEqual(['buzzerActive', 'buzzerOn', 'soundTime', 'pauseTime']);
    expect(module.sketch.map((param) => param.key)).toEqual(['buzzerOn', 'soundTime', 'pauseTime']);
    const breadboard = routeParams(activeBuzzer, defaults(activeBuzzer), 'breadboard', ['board', 'breadboard', 'buzzer']);
    expect(breadboard.byPart.buzzer.map((param) => param.key)).toEqual(['buzzerOn', 'soundTime', 'pauseTime']);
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

describe('servo: 서보모터로 움직임 만들기 (선택)', () => {
  it('90°에서 시작해 30° → 90° → 150°를 1초씩 되풀이해요', () => {
    const { angles, rec } = run(servoTest, {}, 4500);
    expect(angles.map(([, deg]) => deg)).toEqual([90, 30, 90, 150, 30]);
    const times = angles.map(([t]) => t);
    for (let i = 1; i < times.length; i++) expect(Math.abs(times[i] - times[i - 1] - 1000)).toBeLessThanOrEqual(16);
    expect(rec.logs).toContain('myServo.write(30) · 펄스 0.85 ms');
  });

  it('각도와 기다리는 시간을 바꿀 수 있어요', () => {
    const { angles } = run(servoTest, { minAngle: 0, maxAngle: 180, holdMs: 500 }, 2200);
    expect(angles.map(([, deg]) => deg)).toEqual([90, 0, 90, 180, 0]);
  });

  it('핀 표시는 각도와 펄스 길이예요', () => {
    expect(describePin({ level: 30 / 180, mode: 'servo' })).toBe('30° · 0.85 ms');
  });

  describe('세 각도의 맞물림: 작은 각도 ≤ 가운데 각도 ≤ 큰 각도', () => {
    /** 기본값(30, 90, 150)에서 값 하나를 바꾼 뒤의 세 각도 */
    const after = (key: string, value: number, from: Values = {}) => {
      const next: Values = { ...defaults(servoTest), ...from, [key]: value };
      servoTest.constrain!(next, key);
      return [next.minAngle, next.centerAngle, next.maxAngle];
    };

    it('작은 각도를 가운데보다 크게 올리면 가운데 각도가 따라와요', () => {
      expect(after('minAngle', 120)).toEqual([120, 120, 150]);
      const values = { ...defaults(servoTest), minAngle: 120 };
      servoTest.constrain!(values, 'minAngle');
      const sketch = sketchSource(servoTest, values);
      expect(sketch).toContain('const int minAngle = 120;');
      expect(sketch).toContain('const int centerAngle = 120;');
      expect(sketch).toContain('const int maxAngle = 150;');
    });

    it('작은 각도를 끝까지 올리면 세 각도가 모두 180이에요', () => {
      expect(after('minAngle', 180)).toEqual([180, 180, 180]);
    });

    it('큰 각도를 가운데보다 작게 내리면 가운데 각도가 따라와요', () => {
      expect(after('maxAngle', 60)).toEqual([30, 60, 60]);
      expect(after('maxAngle', 0)).toEqual([0, 0, 0]);
    });

    it('가운데 각도를 밖으로 옮기면 넘어선 쪽만 따라와요', () => {
      expect(after('centerAngle', 10)).toEqual([10, 10, 150]);
      expect(after('centerAngle', 170)).toEqual([30, 170, 170]);
    });

    it('순서가 맞으면 아무것도 바꾸지 않아요 (같은 값도 돼요)', () => {
      expect(after('minAngle', 90)).toEqual([90, 90, 150]);
      expect(after('centerAngle', 100)).toEqual([30, 100, 150]);
      expect(after('holdMs', 500)).toEqual([30, 90, 150]);
    });

    it('각도가 아닌 값을 바꿀 때는 각도를 건드리지 않아요 (예전에 저장해 둔 어긋난 각도도 그대로)', () => {
      const saved = { minAngle: 150, centerAngle: 90, maxAngle: 30 };
      expect(after('holdMs', 500, saved)).toEqual([150, 90, 30]);
      // 그 뒤에 각도를 바꾸면 그때 맞춰져요.
      expect(after('centerAngle', 100, saved)).toEqual([100, 100, 100]);
    });

    it('어디서든 되돌리면 30, 90, 150으로 돌아와요', () => {
      const angles = ['minAngle', 'centerAngle', 'maxAngle'];
      for (const from of [
        { minAngle: 180, centerAngle: 180, maxAngle: 180 },
        { minAngle: 0, centerAngle: 0, maxAngle: 0 },
        { minAngle: 120, centerAngle: 120, maxAngle: 150 },
        { minAngle: 10, centerAngle: 20, maxAngle: 25 },
        { minAngle: 160, centerAngle: 170, maxAngle: 180 },
      ]) {
        const next = resetValues(servoTest, { ...defaults(servoTest), ...from }, angles);
        expect(angles.map((key) => next[key]), JSON.stringify(from)).toEqual([30, 90, 150]);
        // 서보의 조작 카드와 "스케치 값"은 네 값을 함께 되돌려요.
        const all = resetValues(servoTest, { ...defaults(servoTest), ...from, holdMs: 400 }, [...angles, 'holdMs']);
        expect(all).toEqual(defaults(servoTest));
      }
    });

    it('세 각도와 기다리는 시간은 스케치 값이면서 서보의 조작 카드에도 있어요', () => {
      const routed = routeParams(servoTest, defaults(servoTest), 'module', ['board', 'breadboard', 'battery', 'servo']);
      const keys = ['minAngle', 'centerAngle', 'maxAngle', 'holdMs'];
      expect(routed.sketch.map((param) => param.key)).toEqual(keys);
      expect(routed.byPart.servo.map((param) => param.key)).toEqual(keys);
      // 3D 화면을 쓸 수 없으면 한 번만 나와요.
      const flat = routeParams(servoTest, defaults(servoTest), 'module', null);
      expect(flat.sketch.map((param) => param.key)).toEqual(keys);
      expect(flat.byPart).toEqual({});
    });
  });

  it('서보와 건전지 팩만 있어서 보기가 하나이고, 브레드보드의 뒤쪽 레일을 써요', () => {
    expect(viewsOf(servoTest)).toEqual(['module']);
    expect(stageViewOf(servoTest, 'module')).toBe('bench');
    expect(partsOf(servoTest, 'module').map((part) => part.id)).toEqual(['board', 'breadboard', 'battery', 'servo']);
    const { wires } = planWiring(servoTest.circuit, 'module');
    expect(wires.map((wire) => [wire.lead, wire.source ?? wire.pin, wire.to])).toEqual([
      ['battery.plus', '+ 레일', '건전지 팩 +'],
      ['battery.minus', '− 레일', '건전지 팩 −'],
      ['battery.common', 'GND.1', '− 레일 (공통 GND)'],
      ['servo.sig', 'D9', '서보 신호'],
      ['servo.vcc', '+ 레일', '서보 전원'],
      ['servo.gnd', '− 레일', '서보 GND'],
    ]);
    // 건전지 팩의 +는 보드의 5V와 잇지 않아요.
    expect(wires.some((wire) => wire.pin === '5V')).toBe(false);
    expect(wires.filter((wire) => wire.from).every((wire) => wire.from!.row.startsWith('top'))).toBe(true);
  });

  it('브레드보드 회로 검사: + 레일에 보드의 5V를 함께 꽂으면 잘못이에요', () => {
    expect(checkBreadboard(servoTest.circuit)).toEqual([]);
    const shorted = { ...servoTest.circuit, extra: fakeDevice([{ id: 'v', net: '5V', hole: { col: 20, row: 'top+' }, to: '', note: '' }]) };
    expect(checkBreadboard(shorted).map((issue) => issue.kind)).toContain('mixed-nets');
  });

  it('멈추면 신호가 끊겨요', () => {
    const { runtime, rec } = run(servoTest, {}, 300);
    runtime.stop();
    const count = rec.pins.length;
    runtime.update(400, 16);
    expect(rec.pins.length).toBe(count);
  });
});

describe('light-servo-map: 조도센서로 서보 각도 바꾸기 (선택)', () => {
  it('map()은 아두이노처럼 정수로 계산하고 0 쪽으로 버려요', () => {
    expect(arduinoMap(512, 0, 1023, 30, 150)).toBe(90);
    expect(arduinoMap(1023, 0, 1023, 30, 150)).toBe(150);
    expect(arduinoMap(0, 300, 700, 30, 150)).toBe(-60);
    expect(arduinoMap(100, 0, 1023, 30, 150)).toBe(41);
  });

  it('constrain()이 각도 범위를 지켜요', () => {
    const values = { ...defaults(lightServoMap), lightMin: 300, lightMax: 700 };
    expect(angleFor(values, 800)).toEqual({ mapped: 180, angle: 150 });
    expect(angleFor(values, 100)).toEqual({ mapped: -30, angle: 30 });
  });

  it('map()의 마지막 두 인수를 바꾸면 반대로 움직여요', () => {
    const values = { ...defaults(lightServoMap), mapTo: 'down' };
    expect(angleFor(values, 0).angle).toBe(150);
    expect(angleFor(values, 1023).angle).toBe(30);
    expect(sketchSource(lightServoMap, values)).toContain('int angle = map(lightValue, lightMin, lightMax, maxAngle, minAngle);');
  });

  it('0.1초마다 light와 angle을 보내고, 가리면 각도가 작아져요', () => {
    const { lines, rec } = run(lightServoMap, {}, 1000, { changes: [[500, { cover: 100 }]] });
    expect(lines.length).toBeGreaterThanOrEqual(9);
    for (const line of lines) expect(line).toMatch(/^light:\d+,angle:\d+$/);
    const angleOf = (line: string) => Number(line.split('angle:')[1]);
    expect(angleOf(lines.at(-1)!)).toBeLessThan(angleOf(lines[0]) - 20);
    // attach()의 90° 다음에 setup()이 minAngle로 보내요.
    const sentAngles = rec.pins.filter((pin) => pin.mode === 'servo').map((pin) => Math.round(pin.level * 180));
    expect(sentAngles.slice(0, 2)).toEqual([90, 30]);
  });

  it('lightMin < lightMax, minAngle < maxAngle을 지켜요', () => {
    const values = { ...defaults(lightServoMap), lightMin: 900, lightMax: 905 };
    lightServoMap.constrain!(values, 'lightMax');
    expect(values.lightMin).toBe(895);
    const angles = { ...defaults(lightServoMap), minAngle: 160, maxAngle: 150 };
    lightServoMap.constrain!(angles, 'minAngle');
    expect(angles.maxAngle).toBe(165);
  });
});

describe('servo-gate: 거리로 서보 차단기 움직이기 (선택)', () => {
  it('가까우면 열고 멀어지면 닫아요', () => {
    const { angles } = run(servoGate, { distance: 20 }, 1500, { changes: [[800, { distance: 40 }]] });
    // 처음 화면에서 attach()의 90°와 setup()의 닫힘 각도가 함께 가서 30°부터 보여요.
    expect(angles.map(([, deg]) => deg)).toEqual([30, 90, 30]);
    expect(angles[2][0]).toBeGreaterThanOrEqual(800);
  });

  it('응답이 없으면 NO_ECHO를 보내고 열린 채로 있어요', () => {
    const { angles, lines } = run(servoGate, { distance: 20 }, 1500, { changes: [[600, { target: 'none' }]] });
    expect(lines.at(-1)).toBe('NO_ECHO');
    expect(angles.at(-1)![1]).toBe(90);
  });

  it('조건식: <는 경계를 넣지 않고, <=는 넣어요', () => {
    expect(shouldOpen({ thresholdDistance: 30, compare: 'lt' }, 30)).toBe(false);
    expect(shouldOpen({ thresholdDistance: 30, compare: 'le' }, 30)).toBe(true);
  });

  it('두 보기의 동작이 같고, 센서는 보드의 5V를 써요', () => {
    const changes: Change[] = [[500, { distance: 45 }], [1100, { distance: 12 }]];
    const module = run(servoGate, { distance: 25 }, 1800, { changes });
    const breadboard = run(servoGate, { distance: 25 }, 1800, { view: 'breadboard', changes });
    expect(breadboard.lines).toEqual(module.lines);
    expect(breadboard.angles).toEqual(module.angles);
    for (const view of ['module', 'breadboard'] as const) {
      const pins = planWiring(servoGate.circuit, view).wires.map((wire) => wire.source ?? wire.pin);
      expect(pins.filter((pin) => pin === '5V')).toHaveLength(1);
    }
  });
});
