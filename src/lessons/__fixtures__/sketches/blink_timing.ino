// 1일차: 짧게 켜고, 길게 쉬기
void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(200);   // 0.2초 켜진 상태로 기다리기
  digitalWrite(LED_BUILTIN, LOW);
  delay(800);   // 0.8초 꺼진 상태로 기다리기
}
