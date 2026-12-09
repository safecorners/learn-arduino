// millis(): 세 불빛을 각자의 간격으로 깜빡이기
// 왼쪽부터 Ground-GND, Red-D13, Yellow-D12, Green-D11
const int redPin = 13;
const int yellowPin = 12;
const int greenPin = 11;

const unsigned long redInterval = 500;
const unsigned long yellowInterval = 1000;
const unsigned long greenInterval = 1500;

unsigned long redChangedAt = 0;
unsigned long yellowChangedAt = 0;
unsigned long greenChangedAt = 0;

bool redOn = false;
bool yellowOn = false;
bool greenOn = false;

void setup() {
  pinMode(redPin, OUTPUT);
  pinMode(yellowPin, OUTPUT);
  pinMode(greenPin, OUTPUT);
  digitalWrite(redPin, LOW);
  digitalWrite(yellowPin, LOW);
  digitalWrite(greenPin, LOW);

  unsigned long now = millis();
  redChangedAt = now;
  yellowChangedAt = now;
  greenChangedAt = now;
}

void loop() {
  unsigned long now = millis();

  if (now - redChangedAt >= redInterval) {
    redChangedAt = now;
    redOn = !redOn;
    digitalWrite(redPin, redOn ? HIGH : LOW);
  }

  if (now - yellowChangedAt >= yellowInterval) {
    yellowChangedAt = now;
    yellowOn = !yellowOn;
    digitalWrite(yellowPin, yellowOn ? HIGH : LOW);
  }

  if (now - greenChangedAt >= greenInterval) {
    greenChangedAt = now;
    greenOn = !greenOn;
    digitalWrite(greenPin, greenOn ? HIGH : LOW);
  }
}
