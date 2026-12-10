// 버튼 모듈 S-D7 / 서보 신호-D9, 외부 전원, 공통 GND
#include <Servo.h>

const int buttonPin = 7;
const int PRESSED = HIGH;
const int closedAngle = 30;
const int openAngle = 90;
const unsigned long openDuration = 3000;

enum DoorState { CLOSED, OPEN };
DoorState doorState = CLOSED;
Servo doorServo;
unsigned long openedAt = 0;
const unsigned long debounceTime = 30;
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
}
