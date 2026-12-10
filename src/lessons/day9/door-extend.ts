import { circuitLesson } from '../types';
import { BOUNCE, CLOSED_ANGLE, DEBOUNCE, doorCircuit, OPEN_ANGLE, OPEN_DURATION, PRESS, PRESSED_LEVEL } from './circuit';
import { doorProgram } from './door-program';

/**
 * 9일차 넷째 단계: 다시 누르면 시간 연장 (원본 door_extend.ino).
 * 열린 동안의 새 눌림은 OPEN → OPEN 자기 전이예요: 열린 시각을 지금으로 갱신해 3초를 새로 세요.
 */
export const doorExtend = circuitLesson({
  id: 'door-extend',
  title: '확장 · 다시 누르면 시간 연장',
  tag: '시간 연장',
  summary:
    '열려 있는 동안 버튼을 새로 누르면 문을 연 시각을 지금으로 바꿔서, 마지막으로 누른 순간부터 3초를 새로 세요. 상태는 OPEN 그대로인데 타이머만 다시 시작하는 자기 전이예요. 배선은 기본 수업과 같아요.',
  tips: [
    '배선은 기본 수업과 같아요: 버튼 S-7번 핀, 서보 신호-9번 핀, 서보 전원은 건전지 팩, 공통 GND. 시리얼 모니터는 115200 baud예요. 시작하면 `STATE:CLOSED`가 나와요.',
    '3D 화면 위에 붙은 상태 전이도 판에 `OPEN`에서 나가 `OPEN`으로 돌아오는 화살표 "새 버튼 눌림 / 시작 시각 갱신"이 더해졌어요. 열린 동안 다시 누르면 이 화살표가 밝아지고, 판 아랫줄의 `now − openedAt`이 0부터 다시 세요.',
    '남은 시간에 3초를 더하는 것이 아니라 마지막 눌림부터 3초를 새로 세요. 열고 약 2초 뒤에 다시 누르면 처음부터 약 5초에 닫혀요.',
    '`case OPEN:`을 기본 수업과 비교해 보세요. `if (buttonPressed)`로 새 눌림을 먼저 확인하고, 그렇지 않을 때만(`else if`) 시간이 지났는지 확인해요. 같은 반복에서 새 눌림과 시간 만료가 겹치면 새 눌림이 먼저라서 문을 닫지 않아요.',
    '버튼을 누른 채로 있으면 새 눌림은 처음 한 번뿐이라 계속 연장되지 않아요. "누르고 있기"와 "다시 누르기"를 비교해 보세요.',
    '이 스케치는 버튼 처리를 함수로 나누지 않고 `loop()` 안에 적었어요. `buttonPressed`는 이번 반복에서 인정한 새 눌림일 때만 true예요.',
  ],
  checks: [
    { id: 'door-extend-1', label: '열고 약 2초 뒤 다시 눌러 약 5초에 닫히는지 확인했어요.' },
    { id: 'door-extend-2', label: '누르고 있는 것과 다시 누르는 것의 차이를 설명했어요.' },
  ],
  source: { day: 9, step: 'door-extend', file: 'door_extend.ino' },
  params: [PRESSED_LEVEL, CLOSED_ANGLE, OPEN_ANGLE, OPEN_DURATION, DEBOUNCE, PRESS, BOUNCE],
  code: `// 버튼 모듈 S-D7, VCC-5V, GND-GND / 서보 신호-D9
// 서보는 정격에 맞는 외부 전원 사용, Arduino와 GND 공통 연결
#include <Servo.h>

const int buttonPin = 7;
const int servoPin = 9;
const int PRESSED = {{pressedLevel}}; // 먼저 측정: 누를 때 LOW이면 LOW로 변경
const int closedAngle = {{closedAngle}}; // 서보 단독 시험 후 조립에 맞게 조정
const int openAngle = {{openAngle}};
const unsigned long openDuration = {{openDuration}};
const unsigned long debounceTime = {{debounceMs}};

enum DoorState { CLOSED, OPEN };
DoorState doorState = CLOSED;
Servo doorServo;
unsigned long openedAt = 0;
unsigned long lastChangeTime = 0;
int lastReading;
int stableButtonState;

void setup() {
  Serial.begin(115200);
  pinMode(buttonPin, INPUT); // 풀업/풀다운 저항이 있는 버튼 모듈
  lastReading = digitalRead(buttonPin);
  stableButtonState = lastReading;
  doorServo.attach(servoPin);
  doorServo.write(closedAngle);
  Serial.println("STATE:CLOSED");
}

void loop() {
  unsigned long now = millis();
  int currentReading = digitalRead(buttonPin);
  bool buttonPressed = false; // 이번 반복에서 인정한 새 눌림만 true
  if (currentReading != lastReading) {
    lastChangeTime = now;
  }
  if (now - lastChangeTime >= debounceTime &&
      currentReading != stableButtonState) {
    stableButtonState = currentReading;
    buttonPressed = (stableButtonState == PRESSED);
  }
  lastReading = currentReading;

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
      if (buttonPressed) {
        openedAt = now; // 다시 누른 순간부터 3초를 새로 셉니다.
        Serial.println("OPEN -> OPEN (timer reset)");
      } else if (now - openedAt >= openDuration) {
        doorServo.write(closedAngle);
        doorState = CLOSED;
        Serial.println("OPEN -> CLOSED");
      }
      break;
  }
}`,

  circuit: doorCircuit(),

  program: (ctx) => doorProgram(ctx, true),
});
