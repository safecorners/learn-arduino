// 실제 6일차 3단계: millis()로 경과 시간 측정하기

const unsigned long interval = 1000;
unsigned long lastPrintTime = 0;

void setup() {
  Serial.begin(9600);
}

void loop() {
  unsigned long currentTime = millis();

  unsigned long elapsedTime =
      currentTime - lastPrintTime;

  Serial.print("경과 시간: ");
  Serial.println(elapsedTime);

  if (elapsedTime >= interval) {
    Serial.println("1초가 지났습니다.");

    lastPrintTime = currentTime;
  }

  delay(100);
}
