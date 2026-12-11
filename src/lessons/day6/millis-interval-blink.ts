import { trafficLight } from '../../circuit/devices/traffic';
import { createProgram } from '../../sim/program';
import { circuitLesson } from '../types';
import { RED_PIN, secondsText, showLed } from './circuit';

/**
 * 6일차 선택 활동: delay() 없이 millis()만으로 빨간불을 간격마다 뒤집어요 (원본 millis_interval_blink.ino).
 * 진도에는 넣지 않아요.
 */
export const millisIntervalBlink = circuitLesson({
  id: 'millis-interval-blink',
  title: '기다리지 않고 깜빡이기',
  tag: '선택 활동',
  optional: true,
  summary:
    '시간이 남았다면 도전해 보세요. delay()로 프로그램을 멈추지 않고도 빨간불을 일정한 간격으로 깜빡일 수 있어요. 지금 시각에서 이전 시각을 뺀 경과 시간이 간격을 넘을 때마다 불의 상태를 바꿔요.',
  tips: [
    '`currentTime - previousTime`이 경과 시간이에요. 경과 시간이 `interval` 이상이면 `previousTime`을 지금 시각으로 바꾸고 불을 뒤집어요.',
    '`delay()`가 없어서 `loop()`는 쉬지 않고 돌아요. 기다리는 동안에도 버튼이나 센서를 읽는 코드를 함께 넣을 수 있어요.',
    '"간격"을 500, 1000, 2000으로 바꿔 비교해 보세요. `interval`은 불의 상태가 한 번 바뀌는 간격이라서, 켜졌다 꺼지는 한 바퀴는 이 값의 두 배예요.',
    '실행 줄은 평소에는 `if`의 조건을 확인하는 줄에 머물고, 불을 바꾸는 순간에만 안쪽 줄을 지나가요.',
  ],
  checks: [
    { id: 'blink-1', label: 'delay() 없이 LED가 1초마다 바뀌는 것을 확인했어요.' },
    { id: 'blink-2', label: 'interval을 바꾸고 깜빡이는 간격을 비교했어요.' },
  ],
  source: { day: 6, step: 'blink', file: 'millis_interval_blink.ino' },
  params: [{ key: 'interval', label: '간격 interval', pair: 'lamp', type: 'range', min: 100, max: 3000, step: 100, value: 1000, unit: 'ms' }],
  // 주석의 "1초"는 간격에서 만들어요.
  derive: (v) => ({ intervalText: secondsText(Number(v.interval)) }),
  code: `// 실제 6일차 3단계: millis()로 일정한 시간 간격 만들기
// 회로: 신호등 모듈 R-D11, GND-GND
// delay()를 사용하지 않고 {{intervalText}}마다 LED 상태를 바꿉니다.

const int ledPin = 11;

// LED 상태를 바꿀 시간 간격: {{interval}}ms = {{intervalText}}
const unsigned long interval = {{interval}};

bool ledState = false;
unsigned long previousTime = 0;

void setup() {
  Serial.begin(115200);
  pinMode(ledPin, OUTPUT);
  digitalWrite(ledPin, LOW);
}

void loop() {
  // 아두이노가 시작된 뒤 지금까지의 경과 시간
  unsigned long currentTime = millis();

  // 현재 시간 - 이전 시간 = 경과 시간
  // 경과 시간이 interval 이상이면 LED 상태를 바꿉니다.
  if (currentTime - previousTime >= interval) {
    previousTime = currentTime;
    ledState = !ledState;

    if (ledState) {
      digitalWrite(ledPin, HIGH);
      Serial.println("LED:ON");
    } else {
      digitalWrite(ledPin, LOW);
      Serial.println("LED:OFF");
    }
  }

  // delay()가 없으므로 다음 코드를 계속 실행할 수 있습니다.
  // 이 예제에서는 시리얼 입력이나 센서 읽기를 이 자리에 추가할 수 있습니다.
}`,

  circuit: { lamp: trafficLight({ r: RED_PIN }) },

  program(ctx) {
    const { lamp } = ctx.devices;
    // 스케치의 전역 변수예요. 실행할 때마다 setup()에서 처음 값으로 돌려요.
    let ledState = false;
    let previousTime = 0;

    return createProgram(ctx, {
      setup(a) {
        ledState = false;
        previousTime = 0;
        a.line('Serial.begin(115200)');
        a.serial.begin(115200);
        a.line('pinMode(ledPin, OUTPUT)');
        a.line('digitalWrite(ledPin, LOW)', 0);
        lamp.r.set(false);
      },
      loop(a) {
        a.line('unsigned long currentTime = millis()');
        const currentTime = a.millis();

        a.line('if (currentTime - previousTime >= interval)');
        if (currentTime - previousTime >= Number(a.values.interval)) {
          a.line('previousTime = currentTime');
          previousTime = currentTime;
          a.line('ledState = !ledState');
          ledState = !ledState;
          showLed(a, lamp, ledState, 1);
        }
      },
    });
  },
});
