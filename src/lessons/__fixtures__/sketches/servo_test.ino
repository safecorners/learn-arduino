// 7일차 선택 활동 1: 서보 단독 테스트
// 서보 신호-D9, 전원-정격에 맞는 외부 전원, GND-공통 GND
#include <Servo.h>

const int servoPin = 9;
const int minAngle = 30;
const int centerAngle = 90;
const int maxAngle = 150;

Servo myServo;

void setup() {
  myServo.attach(servoPin);
  myServo.write(centerAngle);
  delay(1000);
}

void loop() {
  myServo.write(minAngle);
  delay(1000);

  myServo.write(centerAngle);
  delay(1000);

  myServo.write(maxAngle);
  delay(1000);
}
