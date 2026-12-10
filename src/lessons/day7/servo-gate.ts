import { sonar } from '../../circuit/devices/sonar';
import { createProgram } from '../../sim/program';
import { circuitLesson, type Param, type Values } from '../types';
import { DISTANCE, distanceOf, ECHO_PIN, INTERVAL, pulse, sendDistance, TARGET, TEMPERATURE, TRIG_PIN } from './circuit';
import { angleParam, servoParts, writeServo } from './servo-circuit';

/** 차단기를 여는 기준 거리. 원본은 30cm를 시작용 예시로 둬요. */
const THRESHOLD: Param = {
  key: 'thresholdDistance',
  pair: 'servo',
  label: '기준 거리 thresholdDistance',
  type: 'range',
  min: 5,
  max: 50,
  step: 1,
  value: 30,
  unit: 'cm',
};

/** 조건식의 부등호. 원본은 `<`를 `<=`로 바꾸면 경계에서 어떻게 달라질지 물어요. */
const GATE_COMPARE: Param = {
  key: 'compare',
  pair: 'servo',
  label: '조건식의 부등호',
  type: 'choice',
  value: 'lt',
  options: [
    { value: 'lt', label: '<', note: '측정값이 기준 거리보다 작을 때 열어요.', code: '<' },
    { value: 'le', label: '<=', note: '측정값이 기준 거리와 같을 때도 열어요.', code: '<=' },
  ],
};

/** 스케치의 조건식 `distance < thresholdDistance` (또는 `<=`) */
export function shouldOpen(values: Values, distance: number): boolean {
  const limit = Number(values.thresholdDistance);
  return values.compare === 'le' ? distance <= limit : distance < limit;
}

/**
 * 7일차 선택 활동 3: 거리로 서보 차단기 움직이기 (원본 servo_gate.ino).
 * 후방감지기의 부저 대신 서보: 가까우면 열고, 멀어지면 닫고, 응답이 없으면 그대로 둬요.
 */
export const servoGate = circuitLesson({
  id: 'servo-gate',
  title: '거리로 서보 차단기 움직이기',
  tag: '서보 차단기',
  optional: true,
  summary:
    '초음파 센서로 거리를 재서, 물체가 기준 거리보다 가까우면 차단기를 열고 멀어지면 닫아요. 부저 없이 거리 측정 → 조건 판단 → 서보 동작을 확인하는 예제예요.',
  tips: [
    '서보는 앞 예제의 배선 그대로예요(신호 9번 핀, 전원은 건전지 팩, 공통 GND). 초음파 센서는 VCC-5V, Trig-2번 핀, Echo-3번 핀, GND-GND예요. 시리얼 모니터는 115200 baud예요.',
    '기준 거리보다 가까우면 열림 각도(`openAngle`), 기준 거리 이상이면 닫힘 각도(`closedAngle`)로 가요. 시작 직후에는 닫힘 각도예요.',
    '`NO_ECHO`일 때는 서보를 움직이지 않고 마지막 위치를 지켜요. 응답이 없다고 물체가 멀리 있다고 판단하지 않아요. 책을 "치움"으로 바꿔 확인해요.',
    '시리얼 모니터로 물체의 거리를 확인하고 `thresholdDistance`를 직접 정해요. 기준보다 가까운 곳, 경계, 먼 곳에서 각각 시험해요.',
    '`<`를 `<=`로 바꾸면 경계에서 어떻게 달라질지 먼저 생각해 보고, 부등호를 바꿔 확인해요. 측정값은 소수라서 기준과 꼭 같아지는 일은 드물어요.',
    '조립 방향에 맞게 `openAngle`과 `closedAngle`을 조정해요. 서보 둘레의 각도판에 닫힘 각도부터 열림 각도까지가 칠해져 있어요.',
  ],
  checks: [{ id: 'servo-distance-1', label: '거리 기준 안팎의 동작과 NO_ECHO일 때 위치 유지를 확인했어요.' }],
  source: { day: 7, step: 'servo', file: 'servo_gate.ino' },
  params: [
    THRESHOLD,
    GATE_COMPARE,
    angleParam('closedAngle', '닫힘 각도 closedAngle', 30),
    angleParam('openAngle', '열림 각도 openAngle', 90),
    INTERVAL,
    DISTANCE,
    TARGET,
    TEMPERATURE,
  ],
  code: `// 7일차 선택 활동 3: 거리로 서보 차단기 움직이기
// HC-SR04: VCC-5V, Trig-D2, Echo-D3, GND-GND
// 서보 신호-D9, 전원-정격에 맞는 외부 전원, GND-공통 GND
#include <Servo.h>

const int trigPin = 2;
const int echoPin = 3;
const int servoPin = 9;

// 시리얼 모니터로 거리를 측정한 뒤 내 기준을 정하세요.
const int thresholdDistance = {{thresholdDistance}};

// 단독 테스트에서 확인한 닫힘·열림 각도를 사용하세요.
const int closedAngle = {{closedAngle}};
const int openAngle = {{openAngle}};

Servo myServo;

void setup() {
  Serial.begin(115200);
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  myServo.attach(servoPin);
  myServo.write(closedAngle);
}

void loop() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  unsigned long duration = pulseIn(echoPin, HIGH, 30000UL);

  // 응답 없음은 0cm가 아닙니다. 마지막 서보 위치를 유지합니다.
  if (duration == 0) {
    Serial.println("NO_ECHO");
    delay({{intervalMs}});
    return;
  }

  float distance = duration * 0.034 / 2.0;

  if (distance {{compare}} thresholdDistance) {
    myServo.write(openAngle);
  } else {
    myServo.write(closedAngle);
  }

  Serial.print("distance:");
  Serial.println(distance, 1);
  delay({{intervalMs}});
}`,

  circuit: {
    ...servoParts(['closedAngle', 'openAngle']),
    sonar: sonar({ trig: TRIG_PIN, echo: ECHO_PIN }, { spot: [62, 50] }),
  },

  program(ctx) {
    const { servo: motor, sonar: sensor } = ctx.devices;
    return createProgram(ctx, {
      setup(a) {
        a.line('Serial.begin(115200)');
        a.serial.begin(115200);
        a.line('pinMode(trigPin, OUTPUT)');
        a.line('pinMode(echoPin, INPUT)');
        a.line('myServo.attach(servoPin)');
        motor.attach();
        a.line('myServo.write(closedAngle)', 0);
        writeServo(a, motor, Number(a.values.closedAngle));
      },
      *loop(a) {
        const duration = yield* pulse(a, sensor);
        a.line('if (duration == 0)');
        if (duration === 0) {
          a.line('Serial.println("NO_ECHO")');
          a.serial.println('NO_ECHO');
          yield* a.delay(Number(a.values.intervalMs), 'delay(', 0);
          a.line('return;');
          return;
        }
        a.line('float distance');
        const distance = distanceOf(duration);
        a.line('if (distance');
        if (shouldOpen(a.values, distance)) {
          a.line('myServo.write(openAngle)');
          writeServo(a, motor, Number(a.values.openAngle), true);
        } else {
          a.line('myServo.write(closedAngle)', 1);
          writeServo(a, motor, Number(a.values.closedAngle), true);
        }
        sendDistance(a, distance);
        yield* a.delay(Number(a.values.intervalMs), 'delay(', 1);
      },
    });
  },
});
