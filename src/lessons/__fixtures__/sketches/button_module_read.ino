// 실제 6일차 1단계: 버튼 모듈의 평상시 값과 눌림값 확인
// 회로: 버튼 모듈 S-D7, VCC-5V, GND-GND

const int buttonPin = 7;

void setup() {
  Serial.begin(115200);

  // 버튼 모듈에는 보통 풀업 또는 풀다운 저항이 들어 있습니다.
  pinMode(buttonPin, INPUT);
}

void loop() {
  int buttonState = digitalRead(buttonPin);

  Serial.print("button:");
  Serial.println(buttonState);

  delay(100);
}
