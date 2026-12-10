import { createProgram } from '../../sim/program';
import { circuitLesson } from '../types';
import { buttonCircuit, PRESS } from './circuit';

/**
 * 6일차 첫 단계: 버튼 모듈의 평소 값과 눌림값을 시리얼 모니터로 재요 (원본 button_module_read.ino).
 * 버튼은 3D 화면에서 누르고 있거나, 버튼의 조작 카드에 있는 단추를 누르고 있는 동안 눌려요.
 */
export const buttonModuleRead = circuitLesson({
  id: 'button-module-read',
  title: '버튼의 신호 읽기',
  tag: '시작하기',
  summary:
    '버튼을 누르면 아두이노에는 어떤 값이 들어올까요? 0.1초마다 버튼의 값을 읽어 시리얼 모니터에 보내요. 누르기 전과 누르고 있을 때의 숫자를 직접 재서 기록해요.',
  tips: [
    '3D 화면의 버튼을 누르고 있거나, 버튼을 눌러 뜨는 조작 카드의 "누르고 있기" 단추를 누르고 있어 보세요. 스페이스나 엔터를 누르고 있어도 돼요.',
    '`digitalRead()`는 핀의 전압이 높으면 1(HIGH), 낮으면 0(LOW)을 돌려줘요. 핀 표시에서 D7이 바뀌는 것도 보세요.',
    '버튼 모듈마다 눌림값이 달라요. 이 버튼은 누르면 1이지만, 누르면 0인 모듈도 있어요. 다음 수업의 `PRESSED`는 내가 측정한 눌림값으로 정해요.',
    '`pinMode(buttonPin, INPUT)`은 7번 핀을 읽는 데 쓴다는 뜻이에요. 버튼 모듈 안에는 평소 값을 잡아 주는 저항이 들어 있어요.',
    '저항이 없는 버튼을 D7과 GND 사이에 바로 이을 때만 `INPUT_PULLUP`으로 바꾸고, 그때는 눌림값이 `LOW`가 돼요.',
    '브레드보드 보기에서는 택트 스위치와 10kΩ 저항으로 같은 회로를 꾸며요. 저항이 신호선을 GND 쪽으로 잡아 줘서(풀다운) 평소에는 0이 읽혀요.',
  ],
  checks: [
    { id: 'read-1', label: '버튼 모듈의 S·VCC·GND를 배선대로 연결했어요.' },
    { id: 'read-2', label: '시리얼 모니터에서 평소 값과 눌렀을 때의 값을 기록했어요.' },
  ],
  source: { day: 6, step: 'read', file: 'button_module_read.ino' },
  params: [
    // 접점 튐(bounceMs)은 넣지 않아서 이 수업의 버튼은 튀지 않아요. 접점 튐은 다음 수업에서 만나요.
    PRESS,
    { key: 'intervalMs', label: '읽는 간격', pair: 'button', type: 'range', min: 100, max: 1000, step: 50, value: 100, unit: 'ms' },
  ],
  code: `// 실제 6일차 1단계: 버튼 모듈의 평상시 값과 눌림값 확인
// 회로: 버튼 모듈 S-D7, VCC-5V, GND-GND

const int buttonPin = 7;

void setup() {
  Serial.begin(115200);

  // 버튼 모듈에는 보통 풀업 또는 풀다운 저항이 들어 있습니다.
  pinMode(buttonPin, INPUT);
}

void loop() {
  int buttonState = digitalRead(buttonPin);

  Serial.print("button:");
  Serial.println(buttonState);

  delay({{intervalMs}});
}`,

  circuit: buttonCircuit(),

  program(ctx) {
    const { button } = ctx.devices;
    return createProgram(ctx, {
      setup(a) {
        a.line('Serial.begin(115200)');
        a.serial.begin(115200);
        a.line('pinMode(buttonPin, INPUT)');
      },
      *loop(a) {
        a.line('int buttonState = digitalRead(buttonPin)');
        const buttonState = button.read() ? 1 : 0;

        a.line('Serial.print("button:")');
        a.serial.print('button:');
        a.line('Serial.println(buttonState)');
        a.serial.println(buttonState);
        yield* a.delay(Number(a.values.intervalMs), 'delay(', 0);
      },
    });
  },
});
