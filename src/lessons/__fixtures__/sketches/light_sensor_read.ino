// 4일차: 조도센서의 아날로그 값을 읽기
// 모듈 VCC-5V, GND-GND, S 또는 AO-A0
const int lightSensorPin = A0;

void setup() {
  Serial.begin(115200);
}

void loop() {
  int lightValue = analogRead(lightSensorPin);

  Serial.print("light:");
  Serial.println(lightValue);
  delay(500);
}
