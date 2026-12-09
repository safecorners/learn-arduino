// 7일차: 초음파 센서로 거리 측정하기
// HC-SR04: VCC-5V, Trig-D2, Echo-D3, GND-GND
const int trigPin = 2;
const int echoPin = 3;

void setup() {
  Serial.begin(115200);
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
}

void loop() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  // 최대 30ms 동안 기다립니다. 응답이 없으면 0입니다.
  unsigned long duration = pulseIn(echoPin, HIGH, 30000UL);

  if (duration == 0) {
    Serial.println("NO_ECHO");
  } else {
    // 왕복 시간이므로 2로 나눕니다. 단위는 cm입니다.
    float distance = duration * 0.034 / 2.0;
    Serial.print("distance:");
    Serial.println(distance, 1);
  }

  delay(200);
}
