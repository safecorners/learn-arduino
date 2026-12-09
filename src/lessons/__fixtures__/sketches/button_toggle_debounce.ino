// 실제 6일차 4단계: 상태 변수 + 눌림 순간 감지 + 디바운싱
// 회로: 버튼 모듈 S-D7, VCC-5V, GND-GND
//       신호등 모듈 R-D11, GND-GND

const int buttonPin = 7;
const int ledPin = 11;

// button_module_read로 확인한 값에 맞춰 HIGH 또는 LOW로 바꾸세요.
const int PRESSED = HIGH;

// 입력이 이 시간 동안 유지되어야 실제 상태 변화로 인정합니다.
const unsigned long debounceTime = 30;

bool ledState = false;
int lastReading;
// 디바운싱을 거쳐 확정한 버튼 상태입니다.
int buttonState;
unsigned long lastChangeTime = 0;

void setup() {
  Serial.begin(115200);

  pinMode(buttonPin, INPUT);
  pinMode(ledPin, OUTPUT);

  // 시작할 때 읽은 값을 이전값과 확정값의 처음 상태로 사용합니다.
  lastReading = digitalRead(buttonPin);
  buttonState = lastReading;
  digitalWrite(ledPin, LOW);
}

void loop() {
  // 이번 반복에서 사용할 현재 시간을 한 번 저장합니다.
  unsigned long currentTime = millis();

  // 방금 읽은 값입니다. 접점 튐 때문에 아직 믿을 수 없는 값일 수 있습니다.
  int currentReading = digitalRead(buttonPin);

  // 방금 읽은 값과 직전에 읽은 값이 다르면 버튼값이 변한 것입니다.
  // 접점이 다시 튈 수 있으므로, 이 순간부터 안정화 시간을 다시 잽니다.
  if (currentReading != lastReading) {
    lastChangeTime = currentTime;
  }

  // 같은 값이 debounceTime 이상 유지되었을 때만 실제 변화로 인정합니다.
  if (currentTime - lastChangeTime >= debounceTime &&
      currentReading != buttonState) {
    buttonState = currentReading;

    // 안정된 상태가 '눌림'으로 바뀐 순간에 LED 상태를 한 번만 반전합니다.
    if (buttonState == PRESSED) {
      ledState = !ledState;

      if (ledState) {
        digitalWrite(ledPin, HIGH);
        Serial.println("LED:ON");
      } else {
        digitalWrite(ledPin, LOW);
        Serial.println("LED:OFF");
      }
    }
  }

  // 이번에 읽은 값은 다음 loop()에서 '직전에 읽은 값'이 됩니다.
  lastReading = currentReading;
}
