import type { ActiveBuzzer } from '../../circuit/devices/buzzer';
import { DISTANCE as RANGE, TIMEOUT_US, type Sonar } from '../../circuit/devices/sonar';
import type { Arduino } from '../../sim/program';
import { printFloat } from '../../sim/print';
import type { MeasureSpec, Param, Values } from '../types';

/** 초음파 센서의 Trig, Echo와 능동부저의 신호 핀 */
export const TRIG_PIN = 'D2';
export const ECHO_PIN = 'D3';
export const BUZZER_PIN = 'D6';

/** 센서 앞의 책까지의 실제 거리. 3D 화면의 책을 끌어도 이 값이 바뀌어요. */
export const DISTANCE: Param = {
  key: 'distance',
  label: '책까지의 거리',
  on: 'sonar',
  type: 'range',
  min: RANGE.min,
  max: RANGE.max,
  step: 1,
  value: 20,
  unit: 'cm',
};

/** 책을 놓는 방법. 비스듬하거나 치우면 초음파가 돌아오지 않아요. */
export const TARGET: Param = {
  key: 'target',
  label: '책',
  on: 'sonar',
  type: 'choice',
  value: 'face',
  options: [
    { value: 'face', label: '마주 봄', note: '평평한 책을 센서와 수직으로 마주 보게 세웠어요.' },
    { value: 'tilted', label: '비스듬히', note: '책을 비스듬히 돌렸어요. 초음파가 옆으로 튕겨 나가 센서로 돌아오지 않아요.' },
    { value: 'none', label: '치움', note: '센서 앞에 아무것도 없어요. 초음파가 돌아오지 않아요.' },
  ],
};

/** 공기 온도. 소리의 속력이 온도에 따라 달라져서 측정값도 조금 달라져요. */
export const TEMPERATURE: Param = {
  key: 'temperature',
  label: '공기 온도',
  on: 'sonar',
  type: 'range',
  min: 0,
  max: 40,
  step: 5,
  value: 20,
  unit: '°C',
};

/** 원본 스케치는 0.2초마다 재요. */
export const INTERVAL: Param = {
  key: 'intervalMs',
  pair: 'sonar',
  label: '측정 간격',
  type: 'range',
  min: 100,
  max: 2000,
  step: 100,
  value: 200,
  unit: 'ms',
};

/** 부저 모듈이 울리는 신호. 낱개 부저(브레드보드 보기)는 늘 HIGH에 울려서 모듈 보기에만 있어요. */
export const BUZZER_ACTIVE: Param = {
  key: 'buzzerActive',
  label: '이 모듈의 켜짐 신호',
  on: 'buzzer',
  view: 'module',
  type: 'choice',
  value: 'high',
  options: [
    { value: 'high', label: 'HIGH일 때 울림', note: '수업 키트의 모듈처럼 S에 HIGH가 들어오면 울려요.' },
    { value: 'low', label: 'LOW일 때 울림', note: 'S에 LOW가 들어오면 울리는 모듈이에요. 스케치의 BUZZER_ON도 LOW로 바꿔야 해요.' },
  ],
};

/** 스케치의 켜짐 신호. BUZZER_OFF는 그 반대로 함께 바뀌어요. */
export const BUZZER_ON: Param = {
  key: 'buzzerOn',
  pair: 'buzzer',
  label: '켜짐 신호 BUZZER_ON',
  type: 'choice',
  value: 'HIGH',
  options: [
    { value: 'HIGH', label: 'HIGH', note: 'BUZZER_ON = HIGH, BUZZER_OFF = LOW. HIGH일 때 울리는 모듈에 맞아요.', code: 'HIGH' },
    { value: 'LOW', label: 'LOW', note: 'BUZZER_ON = LOW, BUZZER_OFF = HIGH. LOW일 때 울리는 모듈에 맞아요.', code: 'LOW' },
  ],
};

/** BUZZER_OFF: 켜짐 신호의 반대 */
export const buzzerOff = (values: Values) => (values.buzzerOn === 'LOW' ? 'HIGH' : 'LOW');

/** 스케치의 BUZZER_ON 또는 BUZZER_OFF를 부저에 써요. 시리얼이 없는 스케치는 실행 기록에 남겨요. */
export function writeBuzzer(a: Arduino, buzzer: ActiveBuzzer, on: boolean, log = false): void {
  const level = on ? String(a.values.buzzerOn ?? 'HIGH') : buzzerOff(a.values);
  buzzer.write(level === 'HIGH');
  if (log) a.log(`buzzerPin(6) → ${level}`);
}

/**
 * Trig에 펄스를 주고 pulseIn으로 Echo가 HIGH인 시간을 재요.
 * pulseIn은 응답이 올 때까지, 없으면 30ms 동안 기다려요. 짧은 delayMicroseconds는 시간을 쓰지 않는 것으로 쳐요.
 */
export function* pulse(a: Arduino, sensor: Sonar): Generator<number, number, void> {
  a.line('digitalWrite(trigPin, LOW)', 0);
  a.line('delayMicroseconds(2)');
  a.line('digitalWrite(trigPin, HIGH)');
  a.line('delayMicroseconds(10)');
  a.line('digitalWrite(trigPin, LOW)', 1);
  a.line('pulseIn(echoPin, HIGH, 30000UL)');
  const duration = sensor.ping();
  yield (duration || TIMEOUT_US) / 1000;
  return duration;
}

/** 스케치의 거리 계산: duration * 0.034 / 2.0 */
export const distanceOf = (duration: number) => (duration * 0.034) / 2;

/** Serial.print("distance:"); Serial.println(distance, 1); */
export function sendDistance(a: Arduino, distance: number): void {
  a.line('Serial.print("distance:")');
  a.serial.print('distance:');
  a.line('Serial.println(distance, 1)');
  a.serial.println(printFloat(distance, 1));
}

/** 시리얼 한 줄에서 거리를 꺼내요: "distance:29.7" → 29.7 */
export function readDistance(line: string): number | null {
  const found = /^distance:(\d+\.\d)$/.exec(line);
  return found ? Number(found[1]) : null;
}

/** 원본 표의 세 거리 */
const MARKS = [10, 20, 30];

/** 측정 기록: 실제 거리 10, 20, 30cm에서 읽은 값 (원본의 "자로 재고, 센서로 한 번 더 재보세요" 표) */
export const DISTANCE_LOG: MeasureSpec = {
  rows: MARKS.map((cm) => ({ id: String(cm), label: `실제 거리 ${cm}cm` })),
  row(values) {
    const cm = Number(values.distance);
    return values.target === 'face' && MARKS.includes(cm) ? String(cm) : null;
  },
  read: readDistance,
  hint: '책을 마주 보게 세우고 10, 20, 30cm에 두면 읽은 값이 기록돼요.',
};

/** 조건식의 부등호. 원본은 `<`를 `<=`로 바꿔 보라고 해요. */
export const COMPARE: Param = {
  key: 'compare',
  pair: 'buzzer',
  label: '조건식의 부등호',
  type: 'choice',
  value: 'lt',
  options: [
    { value: 'lt', label: '<', note: '측정값이 기준 거리보다 작을 때 울려요.', code: '<' },
    { value: 'le', label: '<=', note: '측정값이 기준 거리와 같을 때도 울려요.', code: '<=' },
  ],
};
