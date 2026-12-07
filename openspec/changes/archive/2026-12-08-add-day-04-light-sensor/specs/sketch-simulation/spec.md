# Spec Delta

## ADDED Requirements

### Requirement: 시리얼 출력
스케치가 `Serial.print()`와 `Serial.println()`으로 보낸 글은 시리얼 모니터에 보낸 그대로 나와야 한다(MUST). `print`로 보낸 글은 같은 줄에 이어지고 `println`에서 줄이 바뀐다. 스케치가 시리얼로 글을 보낼 때 보드의 TX LED가 깜빡인다. 업로드 안내처럼 앱이 알리는 글은 스케치가 보낸 글과 다른 모습(흐린 글씨)으로 보인다.

#### Scenario: print와 println
- **WHEN** 스케치가 `Serial.print("light:")` 다음에 `Serial.println(lightValue)`를 실행하고 값이 690이다
- **THEN** 시리얼 모니터에 `light:690` 한 줄이 나온다

#### Scenario: 스케치가 보낸 글만
- **WHEN** `/lessons/light-sensor-read`에서 스케치를 실행한다
- **THEN** 업로드 안내 뒤로는 `light:` 줄만 나오고, 핀이 바뀐 기록은 나오지 않는다

#### Scenario: TX LED
- **WHEN** 스케치가 시리얼로 한 줄을 보낸다
- **THEN** 보드의 TX LED가 잠깐 켜진다

### Requirement: 시리얼 모니터의 통신 속도
스케치에 `Serial.begin(속도)`가 있으면 시리얼 모니터의 머리에 그 속도가 `115200 baud`처럼 보여야 한다(MUST). 실제 IDE에서 모니터의 속도를 이 값에 맞춰야 한다는 것을 알려 준다.

#### Scenario: 115200
- **WHEN** `/lessons/light-sensor-read`를 연다
- **THEN** 시리얼 모니터의 머리에 "115200 baud"가 보인다

#### Scenario: 9600
- **WHEN** `/lessons/knob`을 연다
- **THEN** 시리얼 모니터의 머리에 "9600 baud"가 보인다

### Requirement: Serial이 없는 스케치의 실행 기록
스케치에 `Serial.begin()`이 없으면 모니터의 이름은 "시리얼 모니터"가 아니라 "실행 기록"이어야 하고 통신 속도는 보이지 않아야 한다(MUST). 이 창에는 전과 같이 핀이 바뀐 기록이 나온다. 이런 스케치는 실행해도 TX LED가 깜빡이지 않는다.

#### Scenario: 신호등 수업
- **WHEN** `/lessons/traffic-red-blink`에서 스케치를 실행한다
- **THEN** 창의 이름이 "실행 기록"이고 `redPin(11) → HIGH` 같은 줄이 나온다
- **AND** 보드의 TX LED는 켜지지 않는다
