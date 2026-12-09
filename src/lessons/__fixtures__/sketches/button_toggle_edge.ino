// 실제 6일차 2단계: 버튼을 누르는 순간에 LED 상태 바꾸기
// 회로: 버튼 모듈 S-D7, VCC-5V, GND-GND
//       신호등 모듈 R-D11, GND-GND
// 이 코드는 디바운싱 전 예제입니다. 한 번 눌렀는데 여러 번 바뀌는지 관찰하세요.

const int buttonPin = 7;
const int ledPin = 11;

// button_module_read로 확인한 값에 맞춰 HIGH 또는 LOW로 바꾸세요.
const int PRESSED = HIGH;

bool ledState = false;
int lastButtonState;
unsigned int pressCount = 0;

void setup() {
  Serial.begin(115200);

  pinMode(buttonPin, INPUT);
  pinMode(ledPin, OUTPUT);

  lastButtonState = digitalRead(buttonPin);
  digitalWrite(ledPin, LOW);
}

void loop() {
  int currentButtonState = digitalRead(buttonPin);

  // 이전에는 눌리지 않았고 지금 눌렀다면, 바로 이 순간이 눌린 순간입니다.
  if (currentButtonState == PRESSED && lastButtonState != PRESSED) {
    pressCount++;

    // 현재 LED 상태의 반대값을 다시 저장합니다.
    // false였다면 true, true였다면 false가 됩니다.
    ledState = !ledState;

    Serial.print("PRESS_COUNT:");
    Serial.println(pressCount);

    if (ledState) {
      digitalWrite(ledPin, HIGH);
      Serial.println("LED:ON");
    } else {
      digitalWrite(ledPin, LOW);
      Serial.println("LED:OFF");
    }
  }

  lastButtonState = currentButtonState;
}
