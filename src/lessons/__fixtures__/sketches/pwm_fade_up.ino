// 3일차: 밝기를 0부터 255까지 올리기
// 신호등 모듈 R-D11, GND-GND
const int redPin = 11;

void setup() {
  pinMode(redPin, OUTPUT);
}

void loop() {
  for (int brightness = 0; brightness <= 255; brightness += 5) {
    analogWrite(redPin, brightness);
    delay(20);
  }
  delay(500);
}
