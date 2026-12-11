import { createProgram } from '../../sim/program';
import { circuitLesson } from '../types';
import { angleParam, servoParts, writeServo } from './servo-circuit';

/**
 * 7일차 선택 활동 1: 서보 단독 테스트 (원본 servo_test.ino).
 * 앱에 있던 Sweep 수업(`servo`)을 원본의 예제로 바꾸고 7일차로 옮겼어요. 주소는 그대로예요.
 * 서보와 건전지 팩만 있어서 두 보기가 같아요. 그래서 보기가 하나예요.
 */
export const servoTest = circuitLesson({
  id: 'servo',
  title: '서보모터로 움직임 만들기',
  tag: '서보모터',
  optional: true,
  summary:
    '서보모터는 각도를 알려 주면 그 자리로 돌아가서 버티는 모터예요. 센서 없이 30° → 90° → 150° 순서로 1초씩 움직여 보고, 각도의 숫자를 바꾸며 팔이 어느 방향으로 움직이는지 확인해요.',
  tips: [
    '서보의 신호선(주황)은 9번 핀에, 전원선(빨강)은 건전지 팩의 +에, GND선(갈색)은 건전지 팩의 −에 이어요. 건전지 팩의 −는 보드의 GND와도 이어요(공통 GND). 건전지 팩의 +는 보드의 5V 핀에 잇지 않아요.',
    '이 활동은 정한 각도로 움직이는 서보 기준이에요. 연속 회전형 서보는 쓰지 않아요. 전원을 빼 둔 상태에서 핀 표시와 정격 전압을 먼저 확인해요. 선 색은 제품마다 다를 수 있어요.',
    '`#include <Servo.h>`는 서보 라이브러리를 불러오고, `Servo myServo;`는 서보를 다룰 대상을 만들어요. `myServo.attach(servoPin)`은 9번 핀으로 신호를 보내기 시작하고, `myServo.write(centerAngle)`은 가운데 각도로 가라고 알려요.',
    '30°, 90°, 150°는 시작용 예시예요. 숫자를 바꿔 팔이 어느 방향으로 움직이는지 보고, 서보와 조립 상태에 맞는 범위로 조정해요. 서보 둘레의 각도판에 작은 각도부터 큰 각도까지가 칠해져 있어요.',
    '핀 표시에는 지금 보내는 각도와 펄스 길이가 나와요. 서보는 20ms마다 펄스를 받고, 펄스가 길수록 큰 각도로 가요.',
    '`Servo.h`를 찾을 수 없다는 오류가 나오면 Arduino IDE의 라이브러리 관리자에서 Servo 라이브러리를 설치해요.',
    '처음에는 팔에 아무것도 달지 않고 시험해요. 가벼운 종이를 달면 움직일 때 주변에 걸리지 않는지 확인해요.',
  ],
  checks: [{ id: 'servo-1', label: '서보 단독 예제로 각도와 움직이는 방향을 확인했어요.' }],
  source: { day: 7, step: 'servo', file: 'servo_test.ino' },
  params: [
    angleParam('minAngle', '작은 각도 minAngle', 30),
    angleParam('centerAngle', '가운데 각도 centerAngle', 90),
    angleParam('maxAngle', '큰 각도 maxAngle', 150),
    { key: 'holdMs', label: '각도마다 기다리는 시간', pair: 'servo', type: 'range', min: 200, max: 3000, step: 100, value: 1000, unit: 'ms' },
  ],
  /**
   * 작은 각도 ≤ 가운데 각도 ≤ 큰 각도가 되게 맞춰요. 바꾼 값은 그대로 두고, 어긋난 값을 바꾼 값과 같은 값으로 데려와요.
   * 각도판에 칠하는 범위(minAngle~maxAngle)가 뒤집히지 않아요.
   */
  constrain(v, changed) {
    // 각도를 바꿨을 때만 맞춰요. 기다리는 시간을 바꿨다고 각도를 건드리지 않아요.
    if (changed !== 'minAngle' && changed !== 'centerAngle' && changed !== 'maxAngle') return;
    const min = Number(v.minAngle);
    const center = Number(v.centerAngle);
    const max = Number(v.maxAngle);
    if (changed === 'maxAngle') {
      v.centerAngle = Math.min(center, max);
      v.minAngle = Math.min(min, Number(v.centerAngle));
    } else if (changed === 'centerAngle') {
      v.minAngle = Math.min(min, center);
      v.maxAngle = Math.max(max, center);
    } else {
      v.centerAngle = Math.max(center, min);
      v.maxAngle = Math.max(max, Number(v.centerAngle));
    }
  },
  code: `// 7일차 선택 활동 1: 서보 단독 테스트
// 서보 신호-D9, 전원-정격에 맞는 외부 전원, GND-공통 GND
#include <Servo.h>

const int servoPin = 9;
const int minAngle = {{minAngle}};
const int centerAngle = {{centerAngle}};
const int maxAngle = {{maxAngle}};

Servo myServo;

void setup() {
  myServo.attach(servoPin);
  myServo.write(centerAngle);
  delay({{holdMs}});
}

void loop() {
  myServo.write(minAngle);
  delay({{holdMs}});

  myServo.write(centerAngle);
  delay({{holdMs}});

  myServo.write(maxAngle);
  delay({{holdMs}});
}`,
  views: ['module'],
  circuit: servoParts(['minAngle', 'maxAngle']),

  program(ctx) {
    const { servo: motor } = ctx.devices;
    return createProgram(ctx, {
      *setup(a) {
        a.line('myServo.attach(servoPin)');
        motor.attach();
        a.log('myServo.attach(9) · 9번 핀으로 신호를 보내기 시작해요');
        a.line('myServo.write(centerAngle)', 0);
        writeServo(a, motor, Number(a.values.centerAngle), true);
        yield* a.delay(Number(a.values.holdMs), 'delay(', 0);
      },
      *loop(a) {
        const hold = Number(a.values.holdMs);
        a.line('myServo.write(minAngle)');
        writeServo(a, motor, Number(a.values.minAngle), true);
        yield* a.delay(hold, 'delay(', 1);
        a.line('myServo.write(centerAngle)', 1);
        writeServo(a, motor, Number(a.values.centerAngle), true);
        yield* a.delay(hold, 'delay(', 2);
        a.line('myServo.write(maxAngle)');
        writeServo(a, motor, Number(a.values.maxAngle), true);
        yield* a.delay(hold, 'delay(', 3);
      },
    });
  },
});
