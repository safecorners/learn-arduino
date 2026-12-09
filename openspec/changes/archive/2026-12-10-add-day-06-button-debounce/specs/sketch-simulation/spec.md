# Spec Delta

## ADDED Requirements

### Requirement: 기다리지 않는 loop()의 실행 줄
`delay()` 없이 도는 `loop()`는 한 바퀴를 1ms로 쳐서 실행해야 한다(MUST). 실행 줄은 평소에는 `loop()`의 마지막 줄을 강조하고, 평소와 다른 길로 간 바퀴(조건문의 안쪽을 실행한 바퀴)는 평소에 지나지 않던 줄을 차례로 잠깐씩 보여 준다. 줄을 보여 주는 동안에도 코드는 멈추지 않고 실행된다.

#### Scenario: 평소
- **WHEN** `button-toggle-debounce`를 실행하고 버튼을 누르지 않는다
- **THEN** 실행 줄이 `loop()`의 마지막 줄 `lastReading = currentReading;`에 머문다

#### Scenario: 버튼을 누른 순간
- **WHEN** 버튼을 누른다
- **THEN** 실행 줄이 `ledState = !ledState;`와 `digitalWrite(ledPin, HIGH);`, `Serial.println("LED:ON");`을 차례로 지난 뒤 마지막 줄로 돌아간다

#### Scenario: 처음 한 바퀴
- **WHEN** 스케치를 실행한다
- **THEN** 실행 줄이 `setup()`의 줄과 `loop()` 첫 바퀴의 줄을 차례로 지난다

#### Scenario: 코드는 멈추지 않는다
- **WHEN** 실행 줄이 사건의 줄을 보여 주는 동안 버튼을 뗐다 다시 누른다
- **THEN** 그 누름도 놓치지 않고 빨간불이 바뀐다
