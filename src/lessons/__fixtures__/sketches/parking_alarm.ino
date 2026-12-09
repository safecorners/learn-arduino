// 7일차: 가까워지면 소리로 알려주는 후방감지기
// HC-SR04: VCC-5V, Trig-D2, Echo-D3, GND-GND
// 능동부저: S-D6, VCC-5V, GND-GND
const int trigPin = 2;
const int echoPin = 3;
const int buzzerPin = 6;

// 앞의 능동부저 예제에서 확인한 켜짐·꺼짐 신호를 사용하세요.
const int BUZZER_ON = HIGH;
const int BUZZER_OFF = LOW;

// 30은 시작용 예시입니다. 직접 측정해서 내 기준을 정하세요.
const int alarmDistance = 30;

void setup() {
  Serial.begin(115200);
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  digitalWrite(buzzerPin, BUZZER_OFF);
  pinMode(buzzerPin, OUTPUT);
}

void loop() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  unsigned long duration = pulseIn(echoPin, HIGH, 30000UL);

  // 응답 없음은 거리 0cm가 아닙니다.
  if (duration == 0) {
    digitalWrite(buzzerPin, BUZZER_OFF);
    Serial.println("NO_ECHO");
    delay(200);
    return;
  }

  float distance = duration * 0.034 / 2.0;

  // 측정값을 보고 기준 거리와 조건을 바꿔 실험하세요.
  if (distance < alarmDistance) {
    digitalWrite(buzzerPin, BUZZER_ON);
  } else {
    digitalWrite(buzzerPin, BUZZER_OFF);
  }

  Serial.print("distance:");
  Serial.println(distance, 1);
  delay(200);
}
