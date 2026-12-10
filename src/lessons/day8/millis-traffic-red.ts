import { createProgram } from '../../sim/program';
import { circuitLesson } from '../types';
import { redCircuit, writeLight } from './circuit';

/**
 * 8일차 둘째 단계: 마지막으로 바꾼 시각을 기록하고, 간격이 지나면 빨간불을 뒤집어요 (원본 millis_traffic_red.ino).
 * delay()가 없어서 loop()는 쉬지 않고 돌고, 불빛이 바뀔 때만 시리얼에 그 시각을 보내요.
 */
export const millisTrafficRed = circuitLesson({
  id: 'millis-traffic-red',
  title: '기본 · 빨간불을 1초마다 바꾸기',
  tag: '기본 예제',
  summary:
    '마지막으로 불빛을 바꾼 시각을 previousTime에 기록하고, 지금 시각과의 차이가 interval 이상이 되면 빨간불을 뒤집어요. 기다리는 동안에도 loop()는 계속 반복돼요.',
  tips: [
    '신호등 모듈의 왼쪽부터 Ground, Red, Yellow, Green이에요. Ground는 GND에, Red는 D13에 이어요. 노랑과 초록은 이 예제에서 쓰지 않아요.',
    '네 줄을 이어 읽어요: `unsigned long now = millis()`로 지금 시각을 읽고, `now - previousTime >= interval`로 간격이 지났는지 보고, `previousTime = now`로 바꾼 시각을 기록하고, `redOn = !redOn`으로 켜짐과 꺼짐을 뒤집어요.',
    '1초마다 상태가 바뀌니까 켜짐 1초 + 꺼짐 1초, 한 번 깜빡이는 데 약 2초가 걸려요. `interval`을 500과 2000으로 바꿔 비교해 보세요.',
    '시리얼 모니터(115200 baud)에는 불빛이 바뀔 때만 `changed at(ms):` 다음에 그 시각이 나와요. 이웃한 두 시각의 차이가 `interval`이에요.',
    '실행 줄은 평소에는 `if` 줄에 머물러요. 간격이 지난 순간에만 안쪽 줄을 지나가요.',
  ],
  checks: [
    { id: 'red-blink-1', label: 'R-D13 연결과 HIGH에서 켜짐을 확인했어요.' },
    { id: 'red-blink-2', label: 'interval을 500과 2000으로 바꿔 간격을 비교했어요.' },
  ],
  source: { day: 8, step: 'red-blink', file: 'millis_traffic_red.ino' },
  params: [{ key: 'interval', label: '간격 interval', pair: 'lamp', type: 'range', min: 100, max: 3000, step: 100, value: 1000, unit: 'ms' }],
  code: `// millis() 기본: 신호등 모듈의 빨간불을 1초마다 켜고 끄기
const int redPin = 13;
const unsigned long interval = {{interval}};
unsigned long previousTime = 0;
bool redOn = true;

void setup() {
  Serial.begin(115200);
  pinMode(redPin, OUTPUT);
  digitalWrite(redPin, HIGH);
  previousTime = millis();
}

void loop() {
  unsigned long now = millis();
  if (now - previousTime >= interval) {
    previousTime = now;
    redOn = !redOn;
    digitalWrite(redPin, redOn ? HIGH : LOW);
    Serial.print("changed at(ms):");
    Serial.println(now);
  }
  // 기다리는 동안에도 loop()는 계속 반복됩니다.
}`,

  circuit: redCircuit(),

  program(ctx) {
    const { lamp } = ctx.devices;
    // 스케치의 전역 변수예요. 실행할 때마다 처음 값으로 돌려요.
    let previousTime = 0;
    let redOn = true;

    return createProgram(ctx, {
      setup(a) {
        previousTime = 0;
        redOn = true;
        a.line('Serial.begin(115200)');
        a.serial.begin(115200);
        a.line('pinMode(redPin, OUTPUT)');
        a.line('digitalWrite(redPin, HIGH)');
        lamp.r.set(true);
        a.line('previousTime = millis()');
        previousTime = a.millis();
      },
      loop(a) {
        a.line('unsigned long now = millis()');
        const now = a.millis();
        a.line('if (now - previousTime >= interval)');
        if (now - previousTime >= Number(a.values.interval)) {
          a.line('previousTime = now');
          previousTime = now;
          a.line('redOn = !redOn');
          redOn = !redOn;
          writeLight(a, lamp, 'r', redOn, false);
          a.line('Serial.print("changed at(ms):")');
          a.serial.print('changed at(ms):');
          a.line('Serial.println(now)');
          a.serial.println(now);
        }
      },
    });
  },
});
