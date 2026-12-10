import { createProgram } from '../../sim/program';
import { circuitLesson } from '../types';
import { BOUNCE, buttonOnly, DEBOUNCE, PRESS, PRESSED_LEVEL, pressedLevel } from './circuit';

/**
 * 9일차 둘째 단계: 버튼 디바운싱만 확인하기 (원본 door_button_debounce.ino).
 * 서보와 상태머신 없이 버튼 입력만: 확정한 값이 눌림으로 바뀔 때만 PRESS를 한 번 보내요.
 */
export const doorButtonDebounce = circuitLesson({
  id: 'door-button-debounce',
  title: '버튼 디바운싱만 확인하기',
  tag: '입력 연습',
  summary:
    '자동문을 만들기 전에 버튼 입력만 먼저 확인해요. 같은 값이 30ms 넘게 유지되었을 때만 버튼의 값으로 확정하고, 확정한 값이 눌림으로 바뀔 때만 PRESS를 한 번 보내요. 서보와 상태머신은 아직 쓰지 않아요.',
  tips: [
    '버튼 모듈은 S를 7번 핀에, VCC를 5V에, GND를 GND에 이어요. 시리얼 모니터는 115200 baud예요.',
    '먼저 평소와 눌렀을 때의 값을 재고 `PRESSED`를 정해요. 누를 때 LOW가 읽히는 버튼이면 `PRESSED = LOW`로 바꿔요. 저항 없는 일반 버튼을 D7과 GND 사이에 이을 때만 `INPUT_PULLUP`과 `PRESSED = LOW`를 함께 써요.',
    '`currentReading`은 지금 읽은 값, `lastReading`은 직전에 읽은 값, `lastChangeTime`은 값이 마지막으로 바뀐 시각, `stableButtonState`는 30ms 넘게 유지되어 확정한 값이에요.',
    '값이 바뀔 때마다 시각을 적고, 같은 값이 `debounceTime` 동안 유지되면 확정해요. 확정한 값이 눌림으로 바뀔 때만 `PRESS`를 보내요.',
    '버튼을 한 번 누르고 그대로 있어 보고, 놓았다가 다시 눌러 보세요. 누른 채로 있으면 `PRESS`가 반복되지 않아요. 접점이 튀는 시간은 6일차와 같은 8ms예요.',
    '시작할 때 이미 누르고 있었다면 놓았다가 다시 눌러 시작해요. 시작할 때 읽은 값을 확정한 값으로 쓰기 때문이에요.',
  ],
  checks: [
    { id: 'button-debounce-1', label: '누를 때마다 PRESS가 한 번씩 출력되는지 확인했어요.' },
    { id: 'button-debounce-2', label: '누른 채 유지하면 PRESS가 반복되지 않는 것을 확인했어요.' },
  ],
  source: { day: 9, step: 'button-debounce', file: 'door_button_debounce.ino' },
  params: [PRESSED_LEVEL, DEBOUNCE, PRESS, BOUNCE],
  code: `// 버튼 모듈 S-D7, VCC-5V, GND-GND
const int buttonPin = 7;
const int PRESSED = {{pressedLevel}}; // 측정한 눌림값으로 설정
const unsigned long debounceTime = {{debounceMs}};

int lastReading;
int stableButtonState;
unsigned long lastChangeTime = 0;

void setup() {
  Serial.begin(115200);
  pinMode(buttonPin, INPUT);
  lastReading = digitalRead(buttonPin);
  stableButtonState = lastReading;
}

void loop() {
  unsigned long now = millis();
  int currentReading = digitalRead(buttonPin);
  if (currentReading != lastReading) {
    lastChangeTime = now;
  }
  if (now - lastChangeTime >= debounceTime &&
      currentReading != stableButtonState) {
    stableButtonState = currentReading;
    if (stableButtonState == PRESSED) {
      Serial.println("PRESS");
    }
  }
  lastReading = currentReading;
}`,

  circuit: buttonOnly(),

  program(ctx) {
    const { button } = ctx.devices;
    // 스케치의 전역 변수예요. 실행할 때마다 setup()에서 처음 값으로 돌려요.
    let lastReading = false;
    let stableButtonState = false;
    let lastChangeTime = 0;

    return createProgram(ctx, {
      setup(a) {
        lastChangeTime = 0;
        a.line('Serial.begin(115200)');
        a.serial.begin(115200);
        a.line('pinMode(buttonPin, INPUT)');
        a.line('lastReading = digitalRead(buttonPin)');
        lastReading = button.read();
        a.line('stableButtonState = lastReading');
        stableButtonState = lastReading;
      },
      loop(a) {
        const PRESSED = pressedLevel(a.values);
        const debounceTime = Number(a.values.debounceMs);

        a.line('unsigned long now = millis()');
        const now = a.millis();
        a.line('int currentReading = digitalRead(buttonPin)');
        const currentReading = button.read();
        a.line('if (currentReading != lastReading)');
        if (currentReading !== lastReading) {
          a.line('lastChangeTime = now');
          lastChangeTime = now;
        }
        a.line('if (now - lastChangeTime >= debounceTime');
        if (now - lastChangeTime >= debounceTime && currentReading !== stableButtonState) {
          a.line('stableButtonState = currentReading');
          stableButtonState = currentReading;
          a.line('if (stableButtonState == PRESSED)');
          if (stableButtonState === PRESSED) {
            a.line('Serial.println("PRESS")');
            a.serial.println('PRESS');
          }
        }
        a.line('lastReading = currentReading');
        lastReading = currentReading;
      },
    });
  },
});
