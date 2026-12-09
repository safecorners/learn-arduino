import { createProgram } from '../../sim/program';
import { circuitLesson } from '../types';
import { BOUNCE, PRESS, PRESSED_LEVEL, pressedLevel, showLed, toggleCircuit } from './circuit';

/**
 * 6일차 둘째 단계: 버튼을 누르기 시작한 순간에만 빨간불의 상태를 뒤집어요 (원본 button_toggle_edge.ino).
 * 디바운싱 전의 관찰용 스케치라서, 접점이 튀면 한 번 눌러도 PRESS_COUNT가 여러 번 올라가요.
 * loop()에 delay()가 없어서 한 바퀴를 1ms로 쳐요.
 */
export const buttonToggleEdge = circuitLesson({
  id: 'button-toggle-edge',
  title: '누르는 순간 찾기',
  tag: '상태 변수',
  summary:
    '버튼을 길게 누르고 있어도 누르기 시작한 순간에 한 번만 빨간불의 상태를 바꿔요. 지금 읽은 값과 이전 값을 비교해 눌린 순간을 찾고, 불이 켜져 있는지는 ledState라는 변수에 기억해요. 한 번 눌렀는데 여러 번 바뀌는지도 관찰해요.',
  tips: [
    '`PRESSED`는 앞 수업에서 측정한 눌림값으로 정해요. 이 버튼은 누르면 1이라서 `HIGH`예요.',
    '"이전에는 눌리지 않았고 지금 눌렸다"가 참인 순간이 눌린 순간이에요. 그래서 길게 누르고 있어도 한 번만 세요.',
    '`ledState = !ledState;`는 지금 상태의 반대값을 다시 저장한다는 뜻이에요. `false`였다면 `true`, `true`였다면 `false`가 돼요.',
    '이 스케치는 디바운싱 전의 관찰용 예제예요. 버튼을 여러 번 눌러 보고, `PRESS_COUNT`가 실제로 누른 횟수보다 많이 올라가는지 확인해요.',
    '버튼의 조작 카드에서 "접점이 튀는 시간"을 0으로 바꾸면 튀지 않는 버튼이 돼요. 접점 튐이 관찰되지 않아도, 넷째 수업에서 다른 버튼에도 대비하는 방법을 배워요.',
    '`PRESSED`를 `LOW`로 바꿔 보세요. 측정한 눌림값과 다르게 맞추면 누를 때가 아니라 뗄 때 불이 바뀌어요.',
    '이 `loop()`에는 `delay()`가 없어서 쉬지 않고 돌아요. 실제 보드는 1초에 수만 번 돌고, 이 화면은 1ms에 한 바퀴로 쳐요. 실행 줄은 버튼을 누른 순간에 지나간 줄을 잠깐씩 보여 줘요.',
    '브레드보드 보기에서는 버튼의 10kΩ 저항과 빨간 LED의 저항이 같은 GND 레일에 꽂혀서, 레일을 GND에 잇는 점퍼선은 하나예요.',
  ],
  checks: [
    { id: 'edge-1', label: '측정한 눌림값에 맞춰 PRESSED를 설정했어요.' },
    { id: 'edge-2', label: 'LED가 반전되는 순간과 PRESS_COUNT를 관찰했어요.' },
  ],
  source: { day: 6, step: 'edge', file: 'button_toggle_edge.ino' },
  params: [PRESSED_LEVEL, PRESS, BOUNCE],
  code: `// 실제 6일차 2단계: 버튼을 누르는 순간에 LED 상태 바꾸기
// 회로: 버튼 모듈 S-D7, VCC-5V, GND-GND
//       신호등 모듈 R-D11, GND-GND
// 이 코드는 디바운싱 전 예제입니다. 한 번 눌렀는데 여러 번 바뀌는지 관찰하세요.

const int buttonPin = 7;
const int ledPin = 11;

// button_module_read로 확인한 값에 맞춰 HIGH 또는 LOW로 바꾸세요.
const int PRESSED = {{pressedLevel}};

bool ledState = false;
int lastButtonState;
unsigned int pressCount = 0;

void setup() {
  Serial.begin(115200);

  pinMode(buttonPin, INPUT);
  pinMode(ledPin, OUTPUT);

  lastButtonState = digitalRead(buttonPin);
  digitalWrite(ledPin, LOW);
}

void loop() {
  int currentButtonState = digitalRead(buttonPin);

  // 이전에는 눌리지 않았고 지금 눌렀다면, 바로 이 순간이 눌린 순간입니다.
  if (currentButtonState == PRESSED && lastButtonState != PRESSED) {
    pressCount++;

    // 현재 LED 상태의 반대값을 다시 저장합니다.
    // false였다면 true, true였다면 false가 됩니다.
    ledState = !ledState;

    Serial.print("PRESS_COUNT:");
    Serial.println(pressCount);

    if (ledState) {
      digitalWrite(ledPin, HIGH);
      Serial.println("LED:ON");
    } else {
      digitalWrite(ledPin, LOW);
      Serial.println("LED:OFF");
    }
  }

  lastButtonState = currentButtonState;
}`,

  circuit: toggleCircuit(),

  program(ctx) {
    const { button, lamp } = ctx.devices;
    // 스케치의 전역 변수예요. 실행할 때마다 setup()에서 처음 값으로 돌려요.
    let ledState = false;
    let lastButtonState = false;
    let pressCount = 0;

    return createProgram(ctx, {
      setup(a) {
        ledState = false;
        pressCount = 0;
        a.line('Serial.begin(115200)');
        a.serial.begin(115200);
        a.line('pinMode(buttonPin, INPUT)');
        a.line('pinMode(ledPin, OUTPUT)');
        a.line('lastButtonState = digitalRead(buttonPin)');
        lastButtonState = button.read();
        a.line('digitalWrite(ledPin, LOW)', 0);
        lamp.r.set(false);
      },
      loop(a) {
        const PRESSED = pressedLevel(a.values);
        a.line('int currentButtonState = digitalRead(buttonPin)');
        const currentButtonState = button.read();

        a.line('if (currentButtonState == PRESSED');
        if (currentButtonState === PRESSED && lastButtonState !== PRESSED) {
          a.line('pressCount++');
          pressCount++;
          a.line('ledState = !ledState');
          ledState = !ledState;

          a.line('Serial.print("PRESS_COUNT:")');
          a.serial.print('PRESS_COUNT:');
          a.line('Serial.println(pressCount)');
          a.serial.println(pressCount);

          showLed(a, lamp, ledState, 1);
        }

        a.line('lastButtonState = currentButtonState');
        lastButtonState = currentButtonState;
      },
    });
  },
});
