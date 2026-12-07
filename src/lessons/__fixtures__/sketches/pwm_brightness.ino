// 3일차: brightness를 10, 100, 255로 바꾸고 다시 업로드해 보세요.
const int redPin = 11;
int brightness = 100;

void setup() {
  pinMode(redPin, OUTPUT);
}

void loop() {
  analogWrite(redPin, brightness);
}
