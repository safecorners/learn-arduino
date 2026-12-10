import { createProgram } from '../../sim/program';
import { circuitLesson } from '../types';
import { BOUNCE, PRESS, PRESSED_LEVEL, pressedLevel, showLed, toggleCircuit } from './circuit';

/**
 * 6일차 넷째 단계: 같은 값이 디바운싱 시간 동안 유지되어야 버튼의 상태로 확정해요 (원본 button_toggle_debounce.ino).
 * 접점이 튀어도 한 번 누르면 빨간불이 한 번만 바뀌어요.
 */
export const buttonToggleDebounce = circuitLesson({
  id: 'button-toggle-debounce',
  title: '흔들림 없이 한 번만',
  tag: '디바운싱',
  summary:
    '기계식 버튼은 접점이 닿는 아주 짧은 순간에 값이 흔들릴 수 있어요. 같은 값이 30ms 넘게 유지되었을 때만 버튼의 상태로 확정하면, 접점이 튀어도 한 번 누르면 한 번만 바뀌어요. 프로젝트에서는 이 구조를 써요.',
  tips: [
    '`currentReading`은 방금 읽은 값, `lastReading`은 직전 바퀴에 읽은 값, `buttonState`는 30ms 넘게 유지되어 확정한 값이에요.',
    '방금 읽은 값이 직전 값과 다르면 `lastChangeTime`에 지금 시각을 적어요. 접점이 다시 튈 수 있어서, 바뀔 때마다 안정화 시간을 처음부터 다시 재요.',
    '`currentTime`은 이번 바퀴에서 `millis()`를 한 번만 읽어 둔 시각이에요. 한 바퀴 안에서는 같은 시각으로 비교해요.',
    '확정된 상태가 눌림으로 바뀐 순간에만 `ledState`를 뒤집어요. 버튼을 짧게, 길게 눌러 보고 불이 한 번씩만 바뀌는지 확인해요.',
    '"접점이 튀는 시간"은 둘째 수업과 같은 8ms예요. 둘째 수업에서는 여러 번 세던 버튼이 여기서는 한 번만 세지는지 비교해요.',
    '"디바운싱 시간"을 0으로 바꾸면 디바운싱이 없는 것과 같아져요. 다시 여러 번 바뀌는 때가 생기는지 보세요. 너무 길게 하면 빠르게 누른 것을 놓칠 수 있어요.',
    '`PRESSED`는 측정한 눌림값에 맞춰요. `LOW`로 바꾸면 뗄 때 불이 바뀌어요.',
  ],
  checks: [
    { id: 'debounce-1', label: '방금 읽은 값·이전 값·확정된 값의 역할을 구분했어요.' },
    { id: 'debounce-2', label: '여러 번 눌러 LED가 한 번씩 반전되는지 확인했어요.' },
  ],
  source: { day: 6, step: 'debounce', file: 'button_toggle_debounce.ino' },
  params: [
    PRESSED_LEVEL,
    { key: 'debounceMs', label: '디바운싱 시간 debounceTime', pair: 'button', type: 'range', min: 0, max: 100, step: 5, value: 30, unit: 'ms' },
    PRESS,
    BOUNCE,
  ],
  code: `// 실제 6일차 4단계: 상태 변수 + 눌림 순간 감지 + 디바운싱
// 회로: 버튼 모듈 S-D7, VCC-5V, GND-GND
//       신호등 모듈 R-D11, GND-GND

const int buttonPin = 7;
const int ledPin = 11;

// button_module_read로 확인한 값에 맞춰 HIGH 또는 LOW로 바꾸세요.
const int PRESSED = {{pressedLevel}};

// 입력이 이 시간 동안 유지되어야 실제 상태 변화로 인정합니다.
const unsigned long debounceTime = {{debounceMs}};

bool ledState = false;
int lastReading;
// 디바운싱을 거쳐 확정한 버튼 상태입니다.
int buttonState;
unsigned long lastChangeTime = 0;

void setup() {
  Serial.begin(115200);

  pinMode(buttonPin, INPUT);
  pinMode(ledPin, OUTPUT);

  // 시작할 때 읽은 값을 이전값과 확정값의 처음 상태로 사용합니다.
  lastReading = digitalRead(buttonPin);
  buttonState = lastReading;
  digitalWrite(ledPin, LOW);
}

void loop() {
  // 이번 반복에서 사용할 현재 시간을 한 번 저장합니다.
  unsigned long currentTime = millis();

  // 방금 읽은 값입니다. 접점 튐 때문에 아직 믿을 수 없는 값일 수 있습니다.
  int currentReading = digitalRead(buttonPin);

  // 방금 읽은 값과 직전에 읽은 값이 다르면 버튼값이 변한 것입니다.
  // 접점이 다시 튈 수 있으므로, 이 순간부터 안정화 시간을 다시 잽니다.
  if (currentReading != lastReading) {
    lastChangeTime = currentTime;
  }

  // 같은 값이 debounceTime 이상 유지되었을 때만 실제 변화로 인정합니다.
  if (currentTime - lastChangeTime >= debounceTime &&
      currentReading != buttonState) {
    buttonState = currentReading;

    // 안정된 상태가 '눌림'으로 바뀐 순간에 LED 상태를 한 번만 반전합니다.
    if (buttonState == PRESSED) {
      ledState = !ledState;

      if (ledState) {
        digitalWrite(ledPin, HIGH);
        Serial.println("LED:ON");
      } else {
        digitalWrite(ledPin, LOW);
        Serial.println("LED:OFF");
      }
    }
  }

  // 이번에 읽은 값은 다음 loop()에서 '직전에 읽은 값'이 됩니다.
  lastReading = currentReading;
}`,

  circuit: toggleCircuit(),

  program(ctx) {
    const { button, lamp } = ctx.devices;
    // 스케치의 전역 변수예요. 실행할 때마다 setup()에서 처음 값으로 돌려요.
    let ledState = false;
    let lastReading = false;
    let buttonState = false;
    let lastChangeTime = 0;

    return createProgram(ctx, {
      setup(a) {
        ledState = false;
        lastChangeTime = 0;
        a.line('Serial.begin(115200)');
        a.serial.begin(115200);
        a.line('pinMode(buttonPin, INPUT)');
        a.line('pinMode(ledPin, OUTPUT)');
        a.line('lastReading = digitalRead(buttonPin)');
        lastReading = button.read();
        a.line('buttonState = lastReading');
        buttonState = lastReading;
        a.line('digitalWrite(ledPin, LOW)', 0);
        lamp.r.set(false);
      },
      loop(a) {
        const PRESSED = pressedLevel(a.values);
        const debounceTime = Number(a.values.debounceMs);

        a.line('unsigned long currentTime = millis()');
        const currentTime = a.millis();
        a.line('int currentReading = digitalRead(buttonPin)');
        const currentReading = button.read();

        a.line('if (currentReading != lastReading)');
        if (currentReading !== lastReading) {
          a.line('lastChangeTime = currentTime');
          lastChangeTime = currentTime;
        }

        a.line('if (currentTime - lastChangeTime >= debounceTime');
        if (currentTime - lastChangeTime >= debounceTime && currentReading !== buttonState) {
          a.line('buttonState = currentReading');
          buttonState = currentReading;

          a.line('if (buttonState == PRESSED)');
          if (buttonState === PRESSED) {
            a.line('ledState = !ledState');
            ledState = !ledState;
            showLed(a, lamp, ledState, 1);
          }
        }

        a.line('lastReading = currentReading');
        lastReading = currentReading;
      },
    });
  },
});
