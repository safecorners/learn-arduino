import { trafficLight } from '../../circuit/devices/traffic';
import { createProgram } from '../../sim/program';
import { circuitLesson } from '../types';
import { createRedWriter, forLine, RED } from './red';

/**
 * 3일차 셋째 단계: 밝아지는 반복문 뒤에 어두워지는 반복문을 이어, 숨쉬는 듯한 불빛을 만들어요 (원본 pwm_breathe.ino).
 */
export const pwmBreathe = circuitLesson({
  id: 'pwm-breathe',
  title: '숨쉬는 LED 완성하기',
  tag: '함께 만들기',
  summary:
    '밝아진 다음 갑자기 꺼지지 않도록, 값을 줄이는 반복문을 하나 더 넣어요. 두 반복문이 차례로 실행되면서 빛이 숨을 쉬듯 밝아졌다 어두워져요.',
  tips: [
    '둘째 for문은 `brightness = 255`에서 시작해요. `brightness >= 0`인 동안 되풀이하고, 한 번 실행한 뒤 `brightness -= 5`로 5를 빼요.',
    '`brightness -= 5`는 지금 값에서 5를 뺀다는 뜻이에요. 값의 흐름은 255 → 250 → … → 0이에요.',
    '밝아졌다 어두워지는 한 번이 한 주기예요. 기본값이면 52번 × 20ms를 두 번 해서 약 2초예요.',
    '밝아질 때와 어두워질 때 기다리는 시간을 다르게 바꿔서 나만의 호흡 리듬을 만들어 보세요. 예를 들어 천천히 밝아지고 빨리 어두워지게 할 수 있어요.',
    '둘째 반복문을 찾아 첫째와 무엇이 다른지 비교해 보세요. 시작값, 조건, 값의 변화가 모두 반대예요.',
    '배선은 앞 수업과 같아요. 신호등의 R을 11번 핀에, GND를 GND에 이어요.',
  ],
  checks: [
    { id: 'breathe-1', label: '값을 줄이는 반복문을 찾아 설명했어요.' },
    { id: 'breathe-2', label: '밝아졌다 어두워지는 한 주기를 확인했어요.' },
  ],
  source: { day: 3, step: 'breathe', file: 'pwm_breathe.ino' },
  params: [
    { key: 'upMs', label: '밝아질 때 기다리는 시간', pair: 'lamp', type: 'range', min: 5, max: 100, step: 5, value: 20, unit: 'ms' },
    { key: 'downMs', label: '어두워질 때 기다리는 시간', pair: 'lamp', type: 'range', min: 5, max: 100, step: 5, value: 20, unit: 'ms' },
  ],
  code: `// 3일차: 서서히 밝아졌다 어두워지는 LED
// 신호등 모듈 R-D11, GND-GND
const int redPin = 11;

void setup() {
  pinMode(redPin, OUTPUT);
}

void loop() {
  for (int brightness = 0; brightness <= 255; brightness += 5) {
    analogWrite(redPin, brightness);
    delay({{upMs}});
  }

  for (int brightness = 255; brightness >= 0; brightness -= 5) {
    analogWrite(redPin, brightness);
    delay({{downMs}});
  }
}`,

  circuit: { lamp: trafficLight({ r: RED.net }) },

  program(ctx) {
    const red = createRedWriter(ctx.devices.lamp);
    return createProgram(ctx, {
      setup(a) {
        red.reset();
        a.line('pinMode(redPin, OUTPUT)');
      },
      *loop(a) {
        for (let brightness = 0; forLine(a, 0, brightness <= 255); brightness += 5) {
          red.write(a, brightness, 0);
          yield* a.delay(Number(a.values.upMs), 'delay(', 0);
        }

        for (let brightness = 255; forLine(a, 1, brightness >= 0); brightness -= 5) {
          red.write(a, brightness, 1);
          yield* a.delay(Number(a.values.downMs), 'delay(', 1);
        }
      },
    });
  },
});
