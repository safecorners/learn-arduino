// 7일차 선택 활동 2: 조도센서 값으로 서보 각도 바꾸기
// 조도센서 아날로그 출력-A0, VCC-5V, GND-GND
// 서보 신호-D9, 전원-정격에 맞는 외부 전원, GND-공통 GND
#include <Servo.h>

const int lightSensorPin = A0;
const int servoPin = 9;

// 처음에는 Uno의 전체 입력 범위로 실행합니다.
// 측정 후 작은 값과 큰 값으로 바꾸세요. lightMin < lightMax여야 합니다.
const int lightMin = 0;
const int lightMax = 1023;

// 단독 테스트에서 확인한 각도 범위를 사용하세요.
const int minAngle = 30;
const int maxAngle = 150;

Servo myServo;

void setup() {
  Serial.begin(115200);
  myServo.attach(servoPin);
  myServo.write(minAngle);
}

void loop() {
  int lightValue = analogRead(lightSensorPin);

  // 센서값의 범위를 각도의 범위로 바꿉니다.
  int angle = map(lightValue, lightMin, lightMax, minAngle, maxAngle);

  // 측정 범위 밖의 값이 들어와도 정한 각도를 넘지 않게 합니다.
  angle = constrain(angle, minAngle, maxAngle);
  myServo.write(angle);

  Serial.print("light:");
  Serial.print(lightValue);
  Serial.print(",angle:");
  Serial.println(angle);
  delay(100);
}
