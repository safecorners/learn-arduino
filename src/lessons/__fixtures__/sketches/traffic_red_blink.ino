// 2일차: 신호등 모듈의 빨간불 깜빡이기
const int redPin = 11;

void setup() {
  pinMode(redPin, OUTPUT);
}

void loop() {
  digitalWrite(redPin, HIGH);
  delay(1000);
  digitalWrite(redPin, LOW);
  delay(1000);
}
