import { buzzer } from '../../circuit/devices/buzzer';
import { powerRail } from '../../circuit/devices/power-rail';
import { sonar } from '../../circuit/devices/sonar';
import { createProgram } from '../../sim/program';
import { circuitLesson, type Param, type Values } from '../types';
import {
  BUZZER_ACTIVE,
  BUZZER_ON,
  BUZZER_PIN,
  buzzerOff,
  DISTANCE,
  distanceOf,
  ECHO_PIN,
  INTERVAL,
  pulse,
  sendDistance,
  TARGET,
  TEMPERATURE,
  TRIG_PIN,
  writeBuzzer,
} from './circuit';

/** 부저를 켜는 기준 거리. 원본은 30cm를 "시작용 예시"로 둬요. */
const ALARM_DISTANCE: Param = {
  key: 'alarmDistance',
  label: '기준 거리 alarmDistance',
  type: 'range',
  min: 5,
  max: 50,
  step: 1,
  value: 30,
  unit: 'cm',
};

/** 조건식의 부등호. 원본은 `<`를 `<=`로 바꿔 보라고 해요. */
const COMPARE: Param = {
  key: 'compare',
  label: '조건식의 부등호',
  type: 'choice',
  value: 'lt',
  options: [
    { value: 'lt', label: '<', note: '측정값이 기준 거리보다 작을 때 울려요.', code: '<' },
    { value: 'le', label: '<=', note: '측정값이 기준 거리와 같을 때도 울려요.', code: '<=' },
  ],
};

/** 스케치의 조건식 `distance < alarmDistance` (또는 `<=`) */
export function tooClose(values: Values, distance: number): boolean {
  const limit = Number(values.alarmDistance);
  return values.compare === 'le' ? distance <= limit : distance < limit;
}

/**
 * 7일차 셋째 단계: 거리 측정 → 판단 → 소리를 하나로 이은 후방감지기 (원본 parking_alarm.ino).
 * 모듈 보기에서는 두 모듈이 5V를 나눠 쓰도록 브레드보드의 전원 레일을 써요.
 */
export const parkingAlarm = circuitLesson({
  id: 'parking-alarm',
  title: '나만의 후방감지기',
  tag: '함께 만들기',
  summary:
    '초음파 센서와 부저를 함께 이어 기준 거리보다 가까우면 소리를 내는 장치를 만들어요. 측정 → 판단 → 동작, 세 가지를 하나로 연결해요. 먼저 시리얼 모니터에서 값을 보고, 내가 알리고 싶은 거리와 조건을 정해요.',
  tips: [
    '초음파 센서는 VCC-5V, Trig-2번 핀, Echo-3번 핀, GND-GND, 능동부저 모듈은 S-6번 핀, VCC-5V, GND-GND예요. 보드의 5V 핀은 하나라서, 모듈 보기에서는 5V와 GND를 브레드보드의 전원 레일에 이어 두 모듈이 나눠 써요.',
    '코드의 30cm는 시작용 예시예요. 시리얼 모니터의 측정값을 보고 `alarmDistance`를 내 기준으로 바꿔요.',
    '기준 거리 안쪽, 정확히 경계, 바깥쪽에서 각각 어떻게 동작하는지 확인해요. 책을 30cm에 두면 측정값이 29.7cm쯤이라 기준 30보다 작아서 울려요.',
    '`<`를 `<=`로 바꾸면 경계에서 어떤 차이가 생길지 먼저 생각해 보고, 부등호를 바꿔 확인해요. 측정값은 소수라서 기준과 꼭 같아지는 일은 드물어요.',
    '응답이 없을 때(`NO_ECHO`)는 거리 0cm가 아니에요. 스케치는 부저를 끄고 `return`으로 이번 `loop()`를 끝내요. 책을 "치움"으로 바꿔 확인해요.',
    '앞의 능동부저 예제에서 확인한 켜짐·꺼짐 신호를 그대로 써요. 부저 모듈의 켜짐 신호가 LOW라면 `BUZZER_ON`도 LOW로 바꿔요.',
    '모든 장치에 공통으로 들어가는 흐름은 측정 → 판단 → 동작이에요. 5일차의 스마트 가로등과 같은 흐름인데, 입력이 거리, 출력이 소리로 바뀌었어요.',
  ],
  checks: [
    { id: 'alarm-1', label: '시리얼 측정값을 보고 나만의 기준 거리를 정했어요.' },
    { id: 'alarm-active-2', label: '기준 거리 안팎에서 능동부저가 켜지고 꺼지는지 확인했어요.' },
    { id: 'alarm-3', label: '응답이 없을 때 NO_ECHO가 표시되는지 확인했어요.' },
  ],
  source: { day: 7, step: 'alarm', file: 'parking_alarm.ino' },
  params: [ALARM_DISTANCE, COMPARE, BUZZER_ON, INTERVAL, DISTANCE, TARGET, TEMPERATURE, BUZZER_ACTIVE],
  derive: (v) => ({ buzzerOff: buzzerOff(v) }),
  code: `// 7일차: 가까워지면 소리로 알려주는 후방감지기
// HC-SR04: VCC-5V, Trig-D2, Echo-D3, GND-GND
// 능동부저: S-D6, VCC-5V, GND-GND
const int trigPin = 2;
const int echoPin = 3;
const int buzzerPin = 6;

// 앞의 능동부저 예제에서 확인한 켜짐·꺼짐 신호를 사용하세요.
const int BUZZER_ON = {{buzzerOn}};
const int BUZZER_OFF = {{buzzerOff}};

// 30은 시작용 예시입니다. 직접 측정해서 내 기준을 정하세요.
const int alarmDistance = {{alarmDistance}};

void setup() {
  Serial.begin(115200);
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  digitalWrite(buzzerPin, BUZZER_OFF);
  pinMode(buzzerPin, OUTPUT);
}

void loop() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  unsigned long duration = pulseIn(echoPin, HIGH, 30000UL);

  // 응답 없음은 거리 0cm가 아닙니다.
  if (duration == 0) {
    digitalWrite(buzzerPin, BUZZER_OFF);
    Serial.println("NO_ECHO");
    delay({{intervalMs}});
    return;
  }

  float distance = duration * 0.034 / 2.0;

  // 측정값을 보고 기준 거리와 조건을 바꿔 실험하세요.
  if (distance {{compare}} alarmDistance) {
    digitalWrite(buzzerPin, BUZZER_ON);
  } else {
    digitalWrite(buzzerPin, BUZZER_OFF);
  }

  Serial.print("distance:");
  Serial.println(distance, 1);
  delay({{intervalMs}});
}`,

  circuit: {
    // 모듈 보기: 보드의 5V 하나를 레일로 나눠요. 센서는 브레드보드 오른쪽, 부저 모듈은 앞에 놓여요.
    rail: powerRail(),
    sonar: sonar({ trig: TRIG_PIN, echo: ECHO_PIN }, { power: 'rail', spot: [112, 2] }),
    buzzer: buzzer({ s: BUZZER_PIN }, { power: 'rail', spot: [10, 38] }),
  },

  program(ctx) {
    const { sonar: sensor, buzzer: part } = ctx.devices;
    return createProgram(ctx, {
      setup(a) {
        a.line('Serial.begin(115200)');
        a.serial.begin(115200);
        a.line('pinMode(trigPin, OUTPUT)');
        a.line('pinMode(echoPin, INPUT)');
        a.line('digitalWrite(buzzerPin, BUZZER_OFF)', 0);
        writeBuzzer(a, part, false);
        a.line('pinMode(buzzerPin, OUTPUT)');
        part.output();
      },
      *loop(a) {
        const duration = yield* pulse(a, sensor);
        a.line('if (duration == 0)');
        if (duration === 0) {
          a.line('digitalWrite(buzzerPin, BUZZER_OFF)', 1);
          writeBuzzer(a, part, false);
          a.line('Serial.println("NO_ECHO")');
          a.serial.println('NO_ECHO');
          yield* a.delay(Number(a.values.intervalMs), 'delay(', 0);
          a.line('return;');
          return;
        }

        a.line('float distance');
        const distance = distanceOf(duration);
        a.line('if (distance');
        if (tooClose(a.values, distance)) {
          a.line('digitalWrite(buzzerPin, BUZZER_ON)');
          writeBuzzer(a, part, true);
        } else {
          a.line('digitalWrite(buzzerPin, BUZZER_OFF)', 2);
          writeBuzzer(a, part, false);
        }

        sendDistance(a, distance);
        yield* a.delay(Number(a.values.intervalMs), 'delay(', 1);
      },
    });
  },
});
