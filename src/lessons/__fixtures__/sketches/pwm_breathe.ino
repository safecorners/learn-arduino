// 3일차: 서서히 밝아졌다 어두워지는 LED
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

  for (int brightness = 255; brightness >= 0; brightness -= 5) {
    analogWrite(redPin, brightness);
    delay(20);
  }
}
