import { trafficLight } from '../../circuit/devices/traffic';
import { createProgram } from '../../sim/program';
import { circuitLesson } from '../types';
import { createRedWriter, forLine, RED } from './red';

/**
 * 3일차 둘째 단계: for문이 밝기 값을 0부터 255까지 5씩 올려요 (원본 pwm_fade_up.ino).
 * 다 밝아지면 잠깐 쉬고, loop()가 다시 시작하면서 0부터 다시 밝아져요.
 */
export const pwmFadeUp = circuitLesson({
  id: 'pwm-fade-up',
  title: '조금씩 밝아지는 빛 만들기',
  tag: '변수와 반복',
  summary:
    '이번에는 코드가 밝기 값을 바꿔요. for문이 brightness를 0부터 255까지 5씩 키우고, 그때마다 analogWrite()로 밝기를 정해요. 다 밝아지면 잠깐 쉬었다가 loop()가 처음부터 다시 시작해요.',
  tips: [
    'for문은 시작값, 반복 조건, 값의 변화를 한 줄에 적어요. `int brightness = 0`에서 시작하고, `brightness <= 255`인 동안 되풀이하고, 한 번 실행한 뒤 `brightness += 5`로 5를 더해요.',
    '값의 흐름은 0 → 5 → 10 → … → 255예요. 핀 표시의 값이 커지는 것을 따라가 보세요.',
    '반복할 때마다 `delay()`만큼 기다려요. 기본값 20이면 52번 × 20ms라서 약 1초 동안 밝아져요.',
    '한 단계마다 기다리는 시간을 50으로 바꾸면 어떤 변화가 생길까요? 먼저 예상해 보고 바꿔 보세요.',
    '기다리는 시간을 100으로 올리면 실행 줄이 `for` → `analogWrite` → `delay` 순서로 도는 것을 눈으로 따라갈 수 있어요.',
    '반복문을 빠져나오면 0.5초 쉬고, `loop()`가 다시 시작하면서 밝기도 0부터 시작해요. 그래서 다 밝아진 뒤에는 갑자기 꺼져요.',
    '배선은 앞 수업과 같아요. 신호등의 R을 11번 핀에, GND를 GND에 이어요.',
  ],
  checks: [
    { id: 'fade-1', label: 'brightness가 0부터 255까지 5씩 커지는 것을 설명했어요.' },
    { id: 'fade-2', label: 'delay 값을 바꾸고 밝아지는 속도를 비교했어요.' },
  ],
  source: { day: 3, step: 'fade', file: 'pwm_fade_up.ino' },
  params: [
    { key: 'stepMs', label: '한 단계마다 기다리는 시간', pair: 'lamp', type: 'range', min: 5, max: 100, step: 5, value: 20, unit: 'ms' },
    { key: 'pauseMs', label: '다 밝아진 뒤 쉬는 시간', pair: 'lamp', type: 'range', min: 0, max: 2000, step: 100, value: 500, unit: 'ms' },
  ],
  code: `// 3일차: 밝기를 0부터 255까지 올리기
// 신호등 모듈 R-D11, GND-GND
const int redPin = 11;

void setup() {
  pinMode(redPin, OUTPUT);
}

void loop() {
  for (int brightness = 0; brightness <= 255; brightness += 5) {
    analogWrite(redPin, brightness);
    delay({{stepMs}});
  }
  delay({{pauseMs}});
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
          red.write(a, brightness);
          yield* a.delay(Number(a.values.stepMs), 'delay(', 0);
        }
        yield* a.delay(Number(a.values.pauseMs), 'delay(', 1);
      },
    });
  },
});
