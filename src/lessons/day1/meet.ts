import { SimClock } from '../../sim/clock';
import { createProgram } from '../../sim/program';
import { BOARD_PARTS } from '../board-parts';
import type { SceneLesson, SimIO, Values } from '../types';

/**
 * 1일차 둘째 단계: 첫 스케치를 보드에 올려요 (원본 first_upload.ino).
 * 회로 없이 보드의 L LED를 깜빡이고, 보드의 각 부분도 함께 둘러봐요 (부분마다 설명 카드가 붙어요).
 */
export const meet: SceneLesson = {
  id: 'meet',
  title: '내 첫 코드 업로드하기',
  tag: '첫 업로드',
  view: 'board',
  summary:
    '보드의 L 표시 LED를 1초 간격으로 깜빡여요. 보드에 달린 LED를 쓰니까 회로를 꾸미지 않아도 돼요. 보드의 각 부분이 무엇을 하는지도 함께 살펴봐요.',
  tips: [
    '`setup()`은 보드가 시작될 때 한 번 실행돼요. `loop()`는 위에서 아래로 실행한 뒤 다시 처음으로 돌아가요.',
    '`HIGH`로 켜고, `LOW`로 끄고, `delay()`로 기다려요.',
    '`LED_BUILTIN`은 보드에 달린 L LED(13번 핀)를 뜻해요.',
    '보드 위의 점이나 설명 카드를 누르면 그 부분을 크게 보고 설명을 읽을 수 있어요.',
    '실제 보드에 올릴 때는 "복사"한 코드를 새 스케치에 붙여 넣고, 보드와 포트를 고른 뒤 업로드해요.',
    '업로드가 막히면 보드와 포트 선택, USB 케이블(충전 전용인지)을 차례로 확인해요.',
  ],
  checks: [
    { id: 'upload-1', label: 'Arduino Uno와 연결된 포트를 선택하고 업로드했어요.' },
    { id: 'upload-2', label: '보드의 L 표시 LED가 켜졌다 꺼지는 것을 확인했어요.' },
  ],
  source: { day: 1, step: 'upload', file: 'first_upload.ino' },
  // 보드의 각 부분이 설명 카드가 돼요. L LED가 이번 스케치의 주인공이라 맨 앞이에요.
  parts: [
    BOARD_PARTS.led,
    BOARD_PARTS.mcu,
    BOARD_PARTS.usb,
    BOARD_PARTS.jack,
    BOARD_PARTS.digital,
    BOARD_PARTS.analog,
    BOARD_PARTS.power,
    BOARD_PARTS.reset,
  ],
  params: [
    { key: 'interval', label: '깜빡임 간격', pair: 'board-led', type: 'range', min: 100, max: 2000, step: 100, value: 1000, unit: 'ms' },
  ],
  code: `// 1일차: 보드에 내장된 L 표시 LED 깜빡이기
void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay({{interval}});
  digitalWrite(LED_BUILTIN, LOW);
  delay({{interval}});
}`,

  mount({ values: initial }) {
    let values: Values = initial;
    let io: SimIO | null = null;

    // 스케치를 blink처럼 옮겨 써요. 시간은 프레임의 시각이 아니라 스케치의 시계에서 재요.
    // 프레임이 늦어도 다음 깜빡임이 밀리지 않아요.
    const program = createProgram(
      {
        get values() {
          return values;
        },
        clock: new SimClock(),
      },
      {
        // setup()의 pinMode 줄은 강조하지 않아요. 실행 줄은 loop()에서 시작해요.
        *loop(a) {
          a.line('digitalWrite(LED_BUILTIN, HIGH)');
          // Workbench가 D13 신호로 보드의 L LED를 켜고 꺼요.
          io?.pin('D13', 1);
          a.log('LED_BUILTIN(13) → HIGH');
          yield* a.delay(Number(a.values.interval), 'delay(', 0);
          a.line('digitalWrite(LED_BUILTIN, LOW)');
          io?.pin('D13', 0);
          a.log('LED_BUILTIN(13) → LOW');
          yield* a.delay(Number(a.values.interval), 'delay(', 1);
        },
      },
    );

    return {
      setValues(v) {
        values = v;
      },
      start(simIO) {
        io = simIO;
        program.start?.(simIO);
      },
      update(now, dt) {
        program.update?.(now, dt);
      },
      stop() {
        program.stop?.();
        io = null;
      },
      dispose() {},
    };
  },
};
