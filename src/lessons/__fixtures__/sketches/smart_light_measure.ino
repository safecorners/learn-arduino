// 5일차: 자동화 전에 센서값부터 확인하기
const int lightSensorPin = A0;
const int redPin = 11;

void setup() {
  Serial.begin(115200);
  pinMode(redPin, OUTPUT);
  digitalWrite(redPin, LOW);
}

void loop() {
  int lightValue = analogRead(lightSensorPin);

  // 측정한 값으로 정한 조건문을 이 위치에 추가해 보세요.

  Serial.print("light:");
  Serial.println(lightValue);
  delay(100);
}
