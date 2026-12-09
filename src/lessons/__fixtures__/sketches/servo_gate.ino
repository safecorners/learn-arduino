// 7일차 선택 활동 3: 거리로 서보 차단기 움직이기
// HC-SR04: VCC-5V, Trig-D2, Echo-D3, GND-GND
// 서보 신호-D9, 전원-정격에 맞는 외부 전원, GND-공통 GND
#include <Servo.h>

const int trigPin = 2;
const int echoPin = 3;
const int servoPin = 9;

// 시리얼 모니터로 거리를 측정한 뒤 내 기준을 정하세요.
const int thresholdDistance = 30;

// 단독 테스트에서 확인한 닫힘·열림 각도를 사용하세요.
const int closedAngle = 30;
const int openAngle = 90;

Servo myServo;

void setup() {
  Serial.begin(115200);
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  myServo.attach(servoPin);
  myServo.write(closedAngle);
}

void loop() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  unsigned long duration = pulseIn(echoPin, HIGH, 30000UL);

  // 응답 없음은 0cm가 아닙니다. 마지막 서보 위치를 유지합니다.
  if (duration == 0) {
    Serial.println("NO_ECHO");
    delay(200);
    return;
  }

  float distance = duration * 0.034 / 2.0;

  if (distance < thresholdDistance) {
    myServo.write(openAngle);
  } else {
    myServo.write(closedAngle);
  }

  Serial.print("distance:");
  Serial.println(distance, 1);
  delay(200);
}
