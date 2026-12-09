import { createProgram } from '../../sim/program';
import { circuitLesson } from '../types';
import { secondsText } from './circuit';

/**
 * 6일차 셋째 단계: millis()로 경과 시간을 재요 (원본 millis_elapsed_time.ino).
 * 보드만 쓰고, 이 스케치만 시리얼 모니터를 9600 baud로 열어요.
 */
export const millisElapsedTime = circuitLesson({
  id: 'millis-elapsed-time',
  title: '경과 시간 측정하기',
  tag: '시간 측정',
  summary:
    'millis()는 보드가 시작된 뒤 흐른 시간을 밀리초(ms)로 알려 줘요. 지금 시각에서 이전에 기록한 시각을 빼면 그 사이의 경과 시간이 나와요. 경과 시간이 1초를 넘으면 알리고, 그 순간부터 다시 세요.',
  tips: [
    '이 예제는 보드와 USB 케이블만 있으면 돼요. 시리얼 모니터의 통신 속도는 9600 baud로 바꿔요. 모니터 머리에 보이는 속도를 확인해요.',
    '경과 시간이 약 100ms씩 늘어나는지 관찰해요. 1000ms가 1초예요.',
    '경과 시간이 `interval` 이상이 되면 "1초가 지났습니다."가 나와요. `lastPrintTime`을 지금 시각으로 바꾸면 그 순간부터 경과 시간을 다시 세요.',
    '`currentTime - lastPrintTime`이 경과 시간이에요. 지금 시각만 보면 계속 커지기만 해서, 얼마나 지났는지 알려면 이전 시각을 빼야 해요.',
    '이번 `delay(100)`은 출력을 읽기 편하게 늦추는 것뿐이에요. 1초가 지났는지는 `elapsedTime >= interval`로 판단해요. "출력 간격"을 바꿔도 1초를 판단하는 방법은 같아요.',
    '"간격"을 바꾸면 스케치의 `interval`과 알림 글이 함께 바뀌어요. 출력 간격으로 나누어떨어지지 않는 간격이면 알림이 조금 늦게 나오는 것도 보세요.',
    '선택 활동에서는 `delay()`를 완전히 없애고 `millis()`만으로 LED를 깜빡여요.',
  ],
  checks: [
    { id: 'millis-1', label: '시리얼 모니터를 9600 baud로 맞췄어요.' },
    { id: 'millis-2', label: '현재 시간에서 이전 시간을 빼는 이유를 설명할 수 있어요.' },
  ],
  source: { day: 6, step: 'millis', file: 'millis_elapsed_time.ino' },
  params: [
    { key: 'interval', label: '간격 interval', type: 'range', min: 500, max: 3000, step: 100, value: 1000, unit: 'ms' },
    { key: 'printMs', label: '출력 간격', type: 'range', min: 50, max: 500, step: 50, value: 100, unit: 'ms' },
  ],
  // 알림 글의 "1초"는 간격에서 만들어요.
  derive: (v) => ({ intervalText: secondsText(Number(v.interval)) }),
  code: `// 실제 6일차 3단계: millis()로 경과 시간 측정하기

const unsigned long interval = {{interval}};
unsigned long lastPrintTime = 0;

void setup() {
  Serial.begin(9600);
}

void loop() {
  unsigned long currentTime = millis();

  unsigned long elapsedTime =
      currentTime - lastPrintTime;

  Serial.print("경과 시간: ");
  Serial.println(elapsedTime);

  if (elapsedTime >= interval) {
    Serial.println("{{intervalText}}가 지났습니다.");

    lastPrintTime = currentTime;
  }

  delay({{printMs}});
}`,

  // 보드만 써요. 꽂을 부품이 없어서 보기 전환도 없어요.
  circuit: {},
  views: ['module'],

  program(ctx) {
    let lastPrintTime = 0;
    return createProgram(ctx, {
      setup(a) {
        lastPrintTime = 0;
        a.line('Serial.begin(9600)');
        a.serial.begin(9600);
      },
      *loop(a) {
        a.line('unsigned long currentTime = millis()');
        const currentTime = a.millis();

        a.line('unsigned long elapsedTime =');
        const elapsedTime = currentTime - lastPrintTime;

        a.line('Serial.print("경과 시간: ")');
        a.serial.print('경과 시간: ');
        a.line('Serial.println(elapsedTime)');
        a.serial.println(elapsedTime);

        const interval = Number(a.values.interval);
        a.line('if (elapsedTime >= interval)');
        if (elapsedTime >= interval) {
          a.line('가 지났습니다.');
          a.serial.println(`${secondsText(interval)}가 지났습니다.`);
          a.line('lastPrintTime = currentTime');
          lastPrintTime = currentTime;
        }

        yield* a.delay(Number(a.values.printMs), 'delay(', 0);
      },
    });
  },
});
