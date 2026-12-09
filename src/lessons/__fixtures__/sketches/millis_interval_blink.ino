// 실제 6일차 3단계: millis()로 일정한 시간 간격 만들기
// 회로: 신호등 모듈 R-D11, GND-GND
// delay()를 사용하지 않고 1초마다 LED 상태를 바꿉니다.

const int ledPin = 11;

// LED 상태를 바꿀 시간 간격: 1000ms = 1초
const unsigned long interval = 1000;

bool ledState = false;
unsigned long previousTime = 0;

void setup() {
  Serial.begin(115200);
  pinMode(ledPin, OUTPUT);
  digitalWrite(ledPin, LOW);
}

void loop() {
  // 아두이노가 시작된 뒤 지금까지의 경과 시간
  unsigned long currentTime = millis();

  // 현재 시간 - 이전 시간 = 경과 시간
  // 경과 시간이 interval 이상이면 LED 상태를 바꿉니다.
  if (currentTime - previousTime >= interval) {
    previousTime = currentTime;
    ledState = !ledState;

    if (ledState) {
      digitalWrite(ledPin, HIGH);
      Serial.println("LED:ON");
    } else {
      digitalWrite(ledPin, LOW);
      Serial.println("LED:OFF");
    }
  }

  // delay()가 없으므로 다음 코드를 계속 실행할 수 있습니다.
  // 이 예제에서는 시리얼 입력이나 센서 읽기를 이 자리에 추가할 수 있습니다.
}
