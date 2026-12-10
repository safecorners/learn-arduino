import { led } from '../../circuit/devices/led';
import { createProgram } from '../../sim/program';
import { circuitLesson, type ChoiceParam, type Values } from '../types';

const color: ChoiceParam = {
  key: 'color',
  label: 'LED 색',
  type: 'choice',
  value: 'red',
  // 브레드보드 보기에만 낱개 LED가 있어요. LED를 누르면 뜨는 조작 카드에서 골라요.
  view: 'breadboard',
  on: 'led',
  options: [
    { value: 'red', label: '빨강', color: '#ff3b30' },
    { value: 'green', label: '초록', color: '#30d158' },
    { value: 'blue', label: '파랑', color: '#3a7bff' },
    { value: 'yellow', label: '노랑', color: '#ffcc00' },
  ],
};

const colorOf = (v: Values) => color.options.find((o) => o.value === v.color)?.color ?? '#ff3b30';

/**
 * 1일차 셋째 단계: 켜진 시간과 꺼진 시간을 따로 바꿔요 (원본 blink_timing.ino).
 * 스케치는 보드의 L LED(13번 핀)를 깜빡여요. 브레드보드 보기에서는 같은 13번 핀에 낱개 LED를 더 달아 봐요.
 */
export const blink = circuitLesson({
  id: 'blink',
  title: '깜빡이는 속도 바꾸기',
  tag: '시간 바꾸기',
  summary:
    '켜진 시간과 꺼진 시간을 따로 바꾸고 비교해요. delay(1000)은 1000밀리초, 곧 1초 동안 기다린다는 뜻이에요. 이번에는 0.2초 켜고 0.8초 꺼 봐요.',
  tips: [
    '`delay()`의 숫자는 밀리초(ms)예요. 1000이 1초예요.',
    '한 번 켜졌다 꺼지는 데 걸리는 시간은 두 시간을 더한 값이에요.',
    '두 값을 모두 500으로 바꿔 보세요. 켜진 시간과 꺼진 시간이 같아지나요?',
    '두 값을 모두 100으로 바꾸면 더 빨라질까요, 느려질까요?',
    '200과 800을 서로 바꿔 보세요. 한 바퀴의 시간도 달라질까요?',
    '브레드보드 보기에서는 13번 핀에 LED를 하나 더 달아요. 보드의 L LED와 함께 깜빡여요.',
  ],
  checks: [
    { id: 'tempo-1', label: 'delay의 숫자 단위가 밀리초라는 것을 설명할 수 있어요.' },
    { id: 'tempo-2', label: '켜짐·꺼짐 시간을 바꾸고 예상과 실제 동작을 비교했어요.' },
  ],
  source: { day: 1, step: 'tempo', file: 'blink_timing.ino' },
  params: [
    { key: 'onMs', label: '켜져 있는 시간', pair: ['led', 'board-led'], type: 'range', min: 50, max: 2000, step: 50, value: 200, unit: 'ms' },
    { key: 'offMs', label: '꺼져 있는 시간', pair: ['led', 'board-led'], type: 'range', min: 50, max: 2000, step: 50, value: 800, unit: 'ms' },
    color,
  ],
  // 주석에 적는 초 단위 시간은 값에서 만들어요.
  derive: (v) => ({ onSec: Number(v.onMs) / 1000, offSec: Number(v.offMs) / 1000 }),
  code: `// 1일차: 짧게 켜고, 길게 쉬기
void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay({{onMs}});   // {{onSec}}초 켜진 상태로 기다리기
  digitalWrite(LED_BUILTIN, LOW);
  delay({{offMs}});   // {{offSec}}초 꺼진 상태로 기다리기
}`,

  circuit: { led: led({ pin: 'D13', color: colorOf }) },

  program(ctx) {
    const { led } = ctx.devices;
    return createProgram(ctx, {
      *setup(a) {
        a.line('pinMode(LED_BUILTIN, OUTPUT)');
      },
      *loop(a) {
        a.line('digitalWrite(LED_BUILTIN, HIGH)');
        led.set(true);
        a.log('LED_BUILTIN(13) → HIGH');
        yield* a.delay(Number(a.values.onMs), 'delay(', 0);
        a.line('digitalWrite(LED_BUILTIN, LOW)');
        led.set(false);
        a.log('LED_BUILTIN(13) → LOW');
        yield* a.delay(Number(a.values.offMs), 'delay(', 1);
      },
    });
  },
});
