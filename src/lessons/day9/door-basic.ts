import { circuitLesson } from '../types';
import { BOUNCE, CLOSED_ANGLE, DEBOUNCE, doorCircuit, OPEN_ANGLE, OPEN_DURATION, PRESS, PRESSED_LEVEL } from './circuit';
import { doorProgram } from './door-program';

/**
 * 9일차 셋째 단계: 3초 뒤 자동으로 닫기 (원본 door_basic.ino).
 * 버튼 처리는 readButtonPressed()에, 상태 처리는 switch (doorState)에 나눠요. 열린 동안의 새 눌림은 무시해요.
 */
export const doorBasic = circuitLesson({
  id: 'door-basic',
  title: '기본 · 3초 뒤 자동으로 닫기',
  tag: '자동문 기본',
  summary:
    '디바운싱한 버튼으로 자동문을 움직여요. 닫혀 있을 때 버튼을 새로 누르면 문을 열고 그 시각을 적어요. 열려 있을 때는 3초가 지났는지 계속 확인하다가 지나면 닫아요. 3초 동안 멈춰 기다리지 않아요.',
  tips: [
    '버튼 모듈은 S-7번 핀, VCC-5V, GND-GND예요. 서보는 신호를 9번 핀에, 전원을 건전지 팩에 잇고, 건전지 팩의 −와 보드의 GND를 이어요(공통 GND). 건전지 팩의 +는 보드의 5V에 잇지 않아요. 시리얼 모니터는 115200 baud예요.',
    '3D 화면 위에 붙은 상태 전이도 판에서 칠한 원이 지금의 `doorState`예요. 상태가 바뀌면 지나간 화살표가 잠깐 주황으로 밝아지고, 열려 있는 동안에는 판 아랫줄에 `now − openedAt`과 `openDuration`의 비교가 적혀요.',
    '`loop()`는 먼저 `readButtonPressed(now)`로 새 눌림을 확인해 `buttonPressed`에 담고, `switch (doorState)`로 지금 상태의 규칙만 확인해요. 버튼 처리 함수는 앞 수업의 디바운싱과 같아요.',
    '코드에서 세 가지를 찾아보세요: `openedAt = now`는 문을 연 시각 기록, `now - openedAt >= openDuration`은 열고 3초가 지났는지 확인, `doorState = OPEN`은 지금 상태를 열림으로 바꾸기예요.',
    '문을 열고 2초 뒤에 다시 눌러 보세요. 기본 예제는 열린 동안의 새 눌림을 무시해서, 처음 연 시각에서 약 3초 뒤 닫혀요.',
    '버튼을 길게 누른 채로 있어도 새 눌림이 반복해서 생기지 않아요. 닫힌 뒤 저절로 다시 열리지 않는지 확인해요. 시작할 때 이미 누르고 있었다면 놓았다가 다시 눌러요.',
    '서보 단독 시험으로 각도와 방향을 확인한 뒤 `closedAngle`, `openAngle`을 조립에 맞게 조정해요. 서보 둘레의 각도판에 닫힘 각도부터 열림 각도까지 칠해져 있어요. `OPEN`은 열림 각도를 보냈다는 뜻이고, 실제 도착 위치를 재지는 않아요.',
  ],
  checks: [
    { id: 'door-basic-1', label: '눌림값과 닫힘·열림 각도를 확인했어요.' },
    { id: 'door-basic-2', label: '다시 눌러도 최초 열림 시각에서 3초 뒤 닫히는지 확인했어요.' },
    { id: 'door-basic-3', label: '길게 누른 채로 있어도 닫힌 뒤 저절로 열리지 않아요.' },
  ],
  source: { day: 9, step: 'door-basic', file: 'door_basic.ino' },
  params: [PRESSED_LEVEL, CLOSED_ANGLE, OPEN_ANGLE, OPEN_DURATION, DEBOUNCE, PRESS, BOUNCE],
  code: `// 버튼 모듈 S-D7 / 서보 신호-D9, 외부 전원, 공통 GND
#include <Servo.h>

const int buttonPin = 7;
const int PRESSED = {{pressedLevel}};
const int closedAngle = {{closedAngle}};
const int openAngle = {{openAngle}};
const unsigned long openDuration = {{openDuration}};

enum DoorState { CLOSED, OPEN };
DoorState doorState = CLOSED;
Servo doorServo;
unsigned long openedAt = 0;
const unsigned long debounceTime = {{debounceMs}};
int lastReading;
int stableButtonState;
unsigned long lastChangeTime = 0;

// 버튼 처리만 담당: 안정된 새 눌림이 생긴 반복에서만 true
bool readButtonPressed(unsigned long now) {
  int reading = digitalRead(buttonPin);
  bool pressed = false;
  if (reading != lastReading) {
    lastChangeTime = now;
  }
  if (now - lastChangeTime >= debounceTime &&
      reading != stableButtonState) {
    stableButtonState = reading;
    pressed = (stableButtonState == PRESSED);
  }
  lastReading = reading;
  return pressed;
}

void setup() {
  Serial.begin(115200);
  pinMode(buttonPin, INPUT);
  lastReading = digitalRead(buttonPin);
  stableButtonState = lastReading;
  doorServo.attach(9);
  doorServo.write(closedAngle);
}

void loop() {
  unsigned long now = millis();
  bool buttonPressed = readButtonPressed(now);

  switch (doorState) {
    case CLOSED:
      if (buttonPressed) {
        doorServo.write(openAngle);
        openedAt = now;
        doorState = OPEN;
        Serial.println("CLOSED -> OPEN");
      }
      break;

    case OPEN:
      if (now - openedAt >= openDuration) {
        doorServo.write(closedAngle);
        doorState = CLOSED;
        Serial.println("OPEN -> CLOSED");
      }
      break;
  }
}`,

  circuit: doorCircuit(),

  program: (ctx) => doorProgram(ctx, false),
});
