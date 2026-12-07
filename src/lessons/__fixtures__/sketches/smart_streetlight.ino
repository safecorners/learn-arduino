// 5일차: 측정 → 조건 판단 → LED 동작
// 조도센서 S 또는 AO-A0, VCC-5V, GND-GND
// 신호등 모듈 R-D11, GND-GND
const int lightSensorPin = A0;
const int redPin = 11;

// 예시: 어두울 때 200, 밝을 때 800인 경우입니다.
// 반드시 내가 측정한 값 사이의 기준값으로 바꿔보세요.
const int threshold = 500;

void setup() {
  Serial.begin(115200);
  pinMode(redPin, OUTPUT);
}

void loop() {
  int lightValue = analogRead(lightSensorPin);

  // 어두울 때 값이 커지는 모듈이라면 > 로 바꿉니다.
  if (lightValue < threshold) {
    digitalWrite(redPin, HIGH);
  } else {
    digitalWrite(redPin, LOW);
  }

  Serial.print("light:");
  Serial.print(lightValue);
  Serial.print("\tthreshold:");
  Serial.println(threshold);
  delay(100);
}
