import { lightSensor } from '../../circuit/devices/light-sensor';
import { createProgram } from '../../sim/program';
import { SENSOR_PIN, AMBIENT, COVER } from '../day4/sketch';
import { circuitLesson, type Param, type Values } from '../types';
import { angleParam, arduinoMap, constrain, servoParts, writeServo } from './servo-circuit';

/** lightMin과 lightMax, minAngle과 maxAngle 사이의 최소 간격 */
const LIGHT_GAP = 10;
const ANGLE_GAP = 5;

/** map()의 마지막 두 인수. 원본은 순서를 바꿔 반대로 움직여 보라고 해요. */
const MAP_TO: Param = {
  key: 'mapTo',
  label: 'map()의 마지막 두 인수',
  type: 'choice',
  value: 'up',
  options: [
    { value: 'up', label: 'minAngle, maxAngle', note: '센서값이 클수록(밝을수록) 큰 각도로 가요.', code: 'minAngle, maxAngle' },
    {
      value: 'down',
      label: 'maxAngle, minAngle',
      note: '센서값이 클수록 작은 각도로 가요. constrain()의 순서는 그대로 둬요.',
      code: 'maxAngle, minAngle',
    },
  ],
};

/** 스케치의 map()과 constrain(): 센서값에서 서보 각도를 구해요. */
export function angleFor(values: Values, lightValue: number): { mapped: number; angle: number } {
  const [lightMin, lightMax, minAngle, maxAngle] = ['lightMin', 'lightMax', 'minAngle', 'maxAngle'].map((key) => Number(values[key]));
  const [from, to] = values.mapTo === 'down' ? [maxAngle, minAngle] : [minAngle, maxAngle];
  const mapped = arduinoMap(lightValue, lightMin, lightMax, from, to);
  return { mapped, angle: constrain(mapped, minAngle, maxAngle) };
}

/**
 * 7일차 선택 활동 2: 조도센서 값으로 서보 각도 바꾸기 (원본 light_servo_map.ino).
 * 4일차의 조도센서(A0)를 그대로 쓰고, map()으로 센서값의 범위를 각도의 범위로 바꿔요.
 */
export const lightServoMap = circuitLesson({
  id: 'light-servo-map',
  title: '조도센서로 서보 각도 바꾸기',
  tag: 'map()',
  optional: true,
  summary:
    '조도센서의 값을 analogRead()로 읽고, map()으로 서보 각도로 바꿔요. 센서값이 작으면 작은 각도, 크면 큰 각도가 되도록 비례해서 바꿔요. 내가 잰 센서값의 범위로 바꾸면 팔이 더 크게 움직여요.',
  tips: [
    '서보는 앞 예제의 배선 그대로예요(신호 9번 핀, 전원은 건전지 팩, 공통 GND). 조도센서 모듈은 아날로그 출력(AO)을 A0에, VCC를 5V에, GND를 GND에 이어요. DO가 함께 있어도 이 예제에서는 AO를 이어요.',
    '먼저 시리얼 모니터(115200 baud)에서 센서를 가렸을 때와 밝게 비췄을 때의 `light` 값을 비교해요. 이 값은 밝기에 반응하는 센서값이고, 조도 단위인 lux는 아니에요.',
    '`map(lightValue, lightMin, lightMax, minAngle, maxAngle)`은 기본값(0~1023 → 30~150°)에서 0은 30°, 512쯤은 90°, 1023은 150°로 바꿔요. 직접 잰 작은 값을 `lightMin`에, 큰 값을 `lightMax`에 넣어요. 두 값이 같으면 안 돼요.',
    '`map()`은 범위를 바꾸고, `constrain()`은 결과가 정한 각도를 넘지 않게 막아요. 측정한 범위 밖의 센서값이 들어오면 `map()`의 결과도 각도 범위를 벗어날 수 있어요. 시리얼 모니터의 `angle`은 `constrain()`을 지난 값이에요.',
    '`map()`은 정수로 계산해서 소수점 아래를 버려요.',
    '센서 모듈에 따라 밝아질 때 값이 작아지기도 해요. 반대로 움직이게 하려면 `map()`의 마지막 두 인수만 `maxAngle, minAngle`로 바꿔요. `constrain()`의 순서는 그대로 둬요.',
    '센서를 누르면 뜨는 조작 카드에서 가림판과 주변 밝기를 바꿀 수 있어요. 3D 화면의 가림판을 끌어도 돼요.',
  ],
  checks: [{ id: 'servo-light-1', label: '조도센서 측정 범위를 정하고 map()으로 서보 각도를 바꿨어요.' }],
  source: { day: 7, step: 'servo', file: 'light_servo_map.ino' },
  params: [
    { key: 'lightMin', label: '측정한 작은 값 lightMin', pair: 'sensor', type: 'range', min: 0, max: 1023 - LIGHT_GAP, step: 1, value: 0 },
    { key: 'lightMax', label: '측정한 큰 값 lightMax', pair: 'sensor', type: 'range', min: LIGHT_GAP, max: 1023, step: 1, value: 1023 },
    angleParam('minAngle', '작은 각도 minAngle', 30, { max: 180 - ANGLE_GAP }),
    angleParam('maxAngle', '큰 각도 maxAngle', 150, { min: ANGLE_GAP }),
    MAP_TO,
    { key: 'intervalMs', label: '읽는 간격', pair: 'sensor', type: 'range', min: 100, max: 2000, step: 100, value: 100, unit: 'ms' },
    COVER,
    AMBIENT,
  ],
  /** lightMin < lightMax, minAngle < maxAngle가 되도록 바꾼 값의 반대쪽을 밀어요. */
  constrain(v, changed) {
    const push = (low: string, high: string, gap: number, max: number) => {
      if (Number(v[high]) - Number(v[low]) >= gap) return;
      if (changed === high) v[low] = Math.max(0, Number(v[high]) - gap);
      else v[high] = Math.min(max, Number(v[low]) + gap);
    };
    push('lightMin', 'lightMax', LIGHT_GAP, 1023);
    push('minAngle', 'maxAngle', ANGLE_GAP, 180);
  },
  code: `// 7일차 선택 활동 2: 조도센서 값으로 서보 각도 바꾸기
// 조도센서 아날로그 출력-A0, VCC-5V, GND-GND
// 서보 신호-D9, 전원-정격에 맞는 외부 전원, GND-공통 GND
#include <Servo.h>

const int lightSensorPin = A0;
const int servoPin = 9;

// 처음에는 Uno의 전체 입력 범위로 실행합니다.
// 측정 후 작은 값과 큰 값으로 바꾸세요. lightMin < lightMax여야 합니다.
const int lightMin = {{lightMin}};
const int lightMax = {{lightMax}};

// 단독 테스트에서 확인한 각도 범위를 사용하세요.
const int minAngle = {{minAngle}};
const int maxAngle = {{maxAngle}};

Servo myServo;

void setup() {
  Serial.begin(115200);
  myServo.attach(servoPin);
  myServo.write(minAngle);
}

void loop() {
  int lightValue = analogRead(lightSensorPin);

  // 센서값의 범위를 각도의 범위로 바꿉니다.
  int angle = map(lightValue, lightMin, lightMax, {{mapTo}});

  // 측정 범위 밖의 값이 들어와도 정한 각도를 넘지 않게 합니다.
  angle = constrain(angle, minAngle, maxAngle);
  myServo.write(angle);

  Serial.print("light:");
  Serial.print(lightValue);
  Serial.print(",angle:");
  Serial.println(angle);
  delay({{intervalMs}});
}`,

  circuit: {
    ...servoParts(['minAngle', 'maxAngle']),
    sensor: lightSensor({ ao: SENSOR_PIN }, { spot: [18, 46] }),
  },

  program(ctx) {
    const { servo: motor, sensor } = ctx.devices;
    return createProgram(ctx, {
      setup(a) {
        a.line('Serial.begin(115200)');
        a.serial.begin(115200);
        a.line('myServo.attach(servoPin)');
        motor.attach();
        a.line('myServo.write(minAngle)');
        writeServo(a, motor, Number(a.values.minAngle));
      },
      *loop(a) {
        a.line('analogRead(lightSensorPin)');
        const lightValue = sensor.read();
        a.line('int angle = map(');
        const { angle } = angleFor(a.values, lightValue);
        a.line('angle = constrain(');
        a.line('myServo.write(angle)');
        writeServo(a, motor, angle);
        a.line('Serial.print("light:")');
        a.serial.print('light:');
        a.line('Serial.print(lightValue)');
        a.serial.print(lightValue);
        a.line('Serial.print(",angle:")');
        a.serial.print(',angle:');
        a.line('Serial.println(angle)');
        a.serial.println(angle);
        yield* a.delay(Number(a.values.intervalMs), 'delay(', 0);
      },
    });
  },
});
