import { sonar } from '../../circuit/devices/sonar';
import { trafficLight, type Light, type TrafficLight } from '../../circuit/devices/traffic';
import { createProgram, type Arduino } from '../../sim/program';
import { LIGHTS } from '../day2/lights';
import {
  DISTANCE,
  distanceOf,
  ECHO_PIN,
  INTERVAL,
  pulse,
  sendDistance,
  TARGET,
  TEMPERATURE,
  TRIG_PIN,
} from '../day7/circuit';
import { circuitLesson, type Param, type Values } from '../types';

/** 빨간불의 기준 거리. 측정값이 이보다 작으면 빨강이에요. */
const NEAR: Param = {
  key: 'nearDistance',
  pair: 'lamp',
  label: '빨강 기준 nearDistance',
  type: 'range',
  min: 5,
  max: 45,
  step: 1,
  value: 15,
  unit: 'cm',
};

/** 노란불의 기준 거리. 측정값이 이보다 작으면 노랑, 아니면 초록이에요. */
const FAR: Param = {
  key: 'farDistance',
  pair: 'lamp',
  label: '노랑 기준 farDistance',
  type: 'range',
  min: 10,
  max: 50,
  step: 1,
  value: 30,
  unit: 'cm',
};

/** 스케치가 불빛을 쓰는 순서이자 조건을 묻는 순서: 빨강, 노랑, 초록 */
const ORDER: readonly Light[] = ['r', 'y', 'g'];

/** 스케치의 `if … else if … else`: 가까운 쪽부터 묻고 처음 참인 가지의 불빛을 골라요. */
export function lightFor(values: Values, distance: number): Light {
  if (distance < Number(values.nearDistance)) return 'r';
  if (distance < Number(values.farDistance)) return 'y';
  return 'g';
}

/**
 * 한 가지의 세 줄을 실행해요: 고른 불빛은 HIGH, 나머지 둘은 LOW. lit이 null이면 응답 없음 가지라 셋 다 LOW예요.
 * 같은 `digitalWrite(…, LOW)` 줄이 응답 없음 가지에 한 번, 다른 두 불빛의 가지에 한 번씩 나와서 몇 번째 줄인지 함께 알려요.
 */
function show(a: Arduino, lamp: TrafficLight, lit: Light | null): void {
  for (const light of ORDER) {
    const { pin } = LIGHTS[light];
    if (light === lit) {
      a.line(`digitalWrite(${pin}, HIGH)`);
      lamp[light].set(true);
      continue;
    }
    const earlier = lit === null ? [] : ORDER.slice(0, ORDER.indexOf(lit)).filter((branch) => branch !== light);
    a.line(`digitalWrite(${pin}, LOW)`, lit === null ? 0 : 1 + earlier.length);
    lamp[light].set(false);
  }
}

/**
 * 거리에 따라 신호등의 불빛 하나를 켜는 수업이에요. 7일차의 후방감지기(측정 → 판단 → 동작)에서
 * 출력을 부저에서 신호등으로 바꾸고 기준 거리를 둘로 늘렸어요. 원본 수업에는 없는 수업이에요.
 */
export const parkingLight = circuitLesson({
  id: 'parking-light',
  title: '거리에 따라 바뀌는 주차 신호등',
  tag: '프로젝트',
  // "더 해 보기"의 수업은 진도에 넣지 않아요.
  optional: true,
  summary:
    '초음파 센서로 잰 거리에 따라 신호등의 불빛 하나를 켜요. 멀면 초록, 가까워지면 노랑, 아주 가까우면 빨강이에요. 7일차의 후방감지기에서 출력을 소리에서 세 가지 불빛으로 바꾸고, 기준 거리를 둘로 늘렸어요.',
  tips: [
    '초음파 센서는 VCC-5V, Trig-2번 핀, Echo-3번 핀, GND-GND, 신호등은 R-11번 핀, Y-12번 핀, G-13번 핀, GND-GND예요. 7일차의 센서 배선과 2일차의 신호등 배선을 그대로 합쳤어요.',
    '`if` … `else if` … `else`는 위에서부터 차례로 묻고, 처음 참인 가지 하나만 실행해요. `distance < nearDistance`가 참이면 그 아래 조건은 묻지 않아요.',
    '가지마다 세 불빛을 모두 써요. 하나는 HIGH, 나머지 둘은 LOW예요. 켜는 줄만 쓰면 앞에서 켠 불빛이 꺼지지 않고 남아요.',
    '책을 끌어 10cm, 20cm, 40cm에 놓고 불빛이 빨강, 노랑, 초록으로 바뀌는지 봐요. 책을 30cm에 두면 측정값이 29.7cm쯤이라 기준 30보다 작아서 노랑이에요.',
    '두 기준 거리는 시작용 예시예요. 시리얼 모니터의 측정값을 보고 내 기준으로 바꿔요. `nearDistance`는 늘 `farDistance`보다 작아야 해서, 한쪽이 다른 쪽을 넘어가면 다른 쪽이 함께 밀려요.',
    '응답이 없을 때(`NO_ECHO`)는 거리 0cm가 아니에요. 거리를 모르니 세 불빛을 모두 끄고 `return`으로 이번 `loop()`를 끝내요. 책을 "치움"으로 바꿔 확인해요.',
    '13번 핀은 보드의 L LED와도 이어져 있어요. 그래서 초록불이 켜지면 L LED도 함께 켜져요.',
    '흐름은 후방감지기와 같은 측정 → 판단 → 동작이에요. 판단의 결과가 둘(울림, 조용함)에서 셋(빨강, 노랑, 초록)으로 늘었어요.',
  ],
  checks: [
    { id: 'parking-light-1', label: '책을 옮겨 빨강, 노랑, 초록이 차례로 켜지는지 확인했어요.' },
    { id: 'parking-light-2', label: '시리얼 측정값을 보고 두 기준 거리를 내 기준으로 바꿨어요.' },
    { id: 'parking-light-3', label: '응답이 없을 때 세 불빛이 모두 꺼지는지 확인했어요.' },
  ],
  params: [NEAR, FAR, INTERVAL, DISTANCE, TARGET, TEMPERATURE],
  /** nearDistance < farDistance가 되도록 바꾼 값의 반대쪽을 1cm 밀어요. */
  constrain(v, changed) {
    const near = Number(v.nearDistance);
    const far = Number(v.farDistance);
    if (near < far) return;
    if (changed === 'farDistance') v.nearDistance = far - 1;
    else v.farDistance = near + 1;
  },
  code: `// 더 해 보기: 거리에 따라 바뀌는 주차 신호등
// HC-SR04: VCC-5V, Trig-D2, Echo-D3, GND-GND
// 신호등: R-D11, Y-D12, G-D13, GND-GND
const int trigPin = 2;
const int echoPin = 3;
const int redPin = 11;
const int yellowPin = 12;
const int greenPin = 13;

// 시작용 예시입니다. 직접 측정해서 내 기준을 정하세요.
// nearDistance보다 가까우면 빨강, farDistance보다 가까우면 노랑, 그보다 멀면 초록입니다.
const int nearDistance = {{nearDistance}};
const int farDistance = {{farDistance}};

void setup() {
  Serial.begin(115200);
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  pinMode(redPin, OUTPUT);
  pinMode(yellowPin, OUTPUT);
  pinMode(greenPin, OUTPUT);
}

void loop() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  unsigned long duration = pulseIn(echoPin, HIGH, 30000UL);

  // 응답 없음은 거리 0cm가 아닙니다. 거리를 모르니 세 불빛을 모두 끕니다.
  if (duration == 0) {
    digitalWrite(redPin, LOW);
    digitalWrite(yellowPin, LOW);
    digitalWrite(greenPin, LOW);
    Serial.println("NO_ECHO");
    delay({{intervalMs}});
    return;
  }

  float distance = duration * 0.034 / 2.0;

  // 가까운 쪽부터 차례로 묻고, 한 번에 한 불빛만 켭니다.
  if (distance < nearDistance) {
    digitalWrite(redPin, HIGH);
    digitalWrite(yellowPin, LOW);
    digitalWrite(greenPin, LOW);
  } else if (distance < farDistance) {
    digitalWrite(redPin, LOW);
    digitalWrite(yellowPin, HIGH);
    digitalWrite(greenPin, LOW);
  } else {
    digitalWrite(redPin, LOW);
    digitalWrite(yellowPin, LOW);
    digitalWrite(greenPin, HIGH);
  }

  Serial.print("distance:");
  Serial.println(distance, 1);
  delay({{intervalMs}});
}`,

  circuit: {
    // 신호등을 먼저 적어 D13 옆의 GND를 쓰게 해요. 센서는 5V 옆의 GND를 써요. 5V는 센서만 써서 전원 레일이 필요 없어요.
    lamp: trafficLight({ r: LIGHTS.r.net, y: LIGHTS.y.net, g: LIGHTS.g.net }, { at: 14 }),
    sonar: sonar({ trig: TRIG_PIN, echo: ECHO_PIN }, { at: 5, spot: [54, 72] }),
  },

  program(ctx) {
    const { sonar: sensor, lamp } = ctx.devices;
    return createProgram(ctx, {
      setup(a) {
        a.line('Serial.begin(115200)');
        a.serial.begin(115200);
        a.line('pinMode(trigPin, OUTPUT)');
        a.line('pinMode(echoPin, INPUT)');
        a.line('pinMode(redPin, OUTPUT)');
        a.line('pinMode(yellowPin, OUTPUT)');
        a.line('pinMode(greenPin, OUTPUT)');
      },
      *loop(a) {
        const duration = yield* pulse(a, sensor);
        a.line('if (duration == 0)');
        if (duration === 0) {
          show(a, lamp, null);
          a.line('Serial.println("NO_ECHO")');
          a.serial.println('NO_ECHO');
          yield* a.delay(Number(a.values.intervalMs), 'delay(', 0);
          a.line('return;');
          return;
        }

        a.line('float distance');
        const distance = distanceOf(duration);
        const lit = lightFor(a.values, distance);
        a.line('if (distance < nearDistance)');
        if (lit !== 'r') a.line('else if (distance < farDistance)');
        show(a, lamp, lit);

        sendDistance(a, distance);
        yield* a.delay(Number(a.values.intervalMs), 'delay(', 1);
      },
    });
  },
});
