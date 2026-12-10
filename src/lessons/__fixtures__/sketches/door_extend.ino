// 버튼 모듈 S-D7, VCC-5V, GND-GND / 서보 신호-D9
// 서보는 정격에 맞는 외부 전원 사용, Arduino와 GND 공통 연결
#include <Servo.h>

const int buttonPin = 7;
const int servoPin = 9;
const int PRESSED = HIGH; // 먼저 측정: 누를 때 LOW이면 LOW로 변경
const int closedAngle = 30; // 서보 단독 시험 후 조립에 맞게 조정
const int openAngle = 90;
const unsigned long openDuration = 3000;
const unsigned long debounceTime = 30;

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
}
