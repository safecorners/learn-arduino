// 7일차: 3핀 능동부저 모듈 켜고 끄기
// 능동부저: S-D6, VCC-5V, GND-GND
const int buzzerPin = 6;

// HIGH일 때 소리가 나는 모듈 기준입니다.
// LOW일 때 켜지는 모듈이면 아래 두 값을 서로 바꾸세요.
const int BUZZER_ON = HIGH;
const int BUZZER_OFF = LOW;

const unsigned long soundTime = 300;  // 소리가 나는 시간(ms)
const unsigned long pauseTime = 700;  // 쉬는 시간(ms)

void setup() {
  // 출력으로 바꾸기 전에 꺼짐 신호를 준비합니다.
  digitalWrite(buzzerPin, BUZZER_OFF);
  pinMode(buzzerPin, OUTPUT);
}

void loop() {
  digitalWrite(buzzerPin, BUZZER_ON);
  delay(soundTime);
  digitalWrite(buzzerPin, BUZZER_OFF);
  delay(pauseTime);
}
