// millis() 기본: 신호등 모듈의 빨간불을 1초마다 켜고 끄기
const int redPin = 13;
const unsigned long interval = 1000;
unsigned long previousTime = 0;
bool redOn = true;

void setup() {
  Serial.begin(115200);
  pinMode(redPin, OUTPUT);
  digitalWrite(redPin, HIGH);
  previousTime = millis();
}

void loop() {
  unsigned long now = millis();
  if (now - previousTime >= interval) {
    previousTime = now;
    redOn = !redOn;
    digitalWrite(redPin, redOn ? HIGH : LOW);
    Serial.print("changed at(ms):");
    Serial.println(now);
  }
  // 기다리는 동안에도 loop()는 계속 반복됩니다.
}
