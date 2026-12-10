// 버튼 모듈 S-D7, VCC-5V, GND-GND
const int buttonPin = 7;
const int PRESSED = HIGH; // 측정한 눌림값으로 설정
const unsigned long debounceTime = 30;

int lastReading;
int stableButtonState;
unsigned long lastChangeTime = 0;

void setup() {
  Serial.begin(115200);
  pinMode(buttonPin, INPUT);
  lastReading = digitalRead(buttonPin);
  stableButtonState = lastReading;
}

void loop() {
  unsigned long now = millis();
  int currentReading = digitalRead(buttonPin);
  if (currentReading != lastReading) {
    lastChangeTime = now;
  }
  if (now - lastChangeTime >= debounceTime &&
      currentReading != stableButtonState) {
    stableButtonState = currentReading;
    if (stableButtonState == PRESSED) {
      Serial.println("PRESS");
    }
  }
  lastReading = currentReading;
}
