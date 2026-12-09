# lessons-day-06 Specification

## Purpose

6일차 "버튼과 디바운싱"의 수업이 무엇을 담고 어떻게 움직이는지 정합니다. 원본은 `docs/10days-arduino/day-06.mdx`입니다.

## Requirements

### Requirement: 6일차 수업 구성
6일차 묶음 "버튼과 디바운싱"은 원본의 단계 순서대로 수업 5개를 담아야 한다(MUST): `button-module-read` "버튼의 신호 읽기", `button-toggle-edge` "누르는 순간 찾기", `millis-elapsed-time` "경과 시간 측정하기", `button-toggle-debounce` "흔들림 없이 한 번만", `millis-interval-blink` "기다리지 않고 깜빡이기". 마지막 수업은 선택 활동이다. 수업의 제목, 꼬리표, 확인 항목은 원본 단계와 같고, 스케치는 기본값에서 원본 스케치와 같다.

#### Scenario: 수업과 원본 단계
- **WHEN** 6일차 묶음을 펼친다
- **THEN** 다섯 수업이 원본의 순서로 보이고, "기다리지 않고 깜빡이기"에는 "선택" 표시가 있다

#### Scenario: 원본과 같은 스케치
- **WHEN** `/lessons/button-toggle-debounce`의 스케치를 기본값으로 "복사"한다
- **THEN** 복사한 글이 원본 `button_toggle_debounce.ino`와 같다

### Requirement: 버튼 회로
버튼은 누르면 HIGH, 평소에는 LOW를 내야 한다(MUST). 모듈 보기에서는 버튼 모듈의 S를 D7에, VCC를 5V에, GND를 GND에 잇는다. 브레드보드 보기에서는 택트 스위치를 가운데 홈에 걸쳐 꽂고, 한쪽 다리를 5V에, 대각선 맞은편 다리를 D7과 10kΩ 저항에 잇고, 저항의 반대쪽 다리는 GND 레일에 꽂는다. 두 보기에서 스케치는 같다.

#### Scenario: 모듈 보기
- **WHEN** `/lessons/button-module-read`를 모듈 보기로 연다
- **THEN** 카드 표시를 "배선"으로 고르면 5V → 버튼 VCC, GND → 버튼 GND, 7번 핀 → 버튼 S의 배선 카드 세 장이 있다
- **AND** 부품 카드에 "버튼 모듈"이 있고, 누르면 뜨는 조작 카드에 "누르고 있기" 단추가 있다

#### Scenario: 브레드보드 보기
- **WHEN** 브레드보드 보기로 바꾼다
- **THEN** 택트 스위치와 10kΩ 저항이 꽂혀 있고, 점퍼선이 5V, 7번 핀, GND 레일로 간다

#### Scenario: LED와 함께 쓰는 회로
- **WHEN** `/lessons/button-toggle-edge`를 브레드보드 보기로 연다
- **THEN** 빨간 LED의 저항과 버튼의 10kΩ 저항이 같은 GND 레일에 꽂혀 있고, 레일을 GND에 잇는 점퍼선은 하나다

### Requirement: 버튼의 신호 읽기
`button-module-read`는 `digitalRead`로 읽은 버튼의 값을 `button:0` 또는 `button:1`로 보내야 한다(MUST). 버튼을 누르고 있는 동안 1, 떼면 0이다. 읽는 간격은 스케치 값으로 바꿀 수 있다. 이 수업의 버튼은 접점이 튀지 않는다.

#### Scenario: 누르지 않았을 때
- **WHEN** 기본값으로 실행한다
- **THEN** 0.1초마다 `button:0`이 나오고 핀 표시의 D7이 LOW다

#### Scenario: 누르고 있을 때
- **WHEN** 실행 중에 버튼을 누르고 있는다
- **THEN** `button:1`이 나오고 핀 표시의 D7이 HIGH다

#### Scenario: 뗐을 때
- **WHEN** 버튼에서 손을 뗀다
- **THEN** 다시 `button:0`이 나온다

### Requirement: 누르는 순간 찾기
`button-toggle-edge`는 버튼의 값이 눌리지 않음에서 눌림으로 바뀐 순간마다 빨간불의 상태를 뒤집고 `PRESS_COUNT:n`과 `LED:ON` 또는 `LED:OFF`를 보내야 한다(MUST). 디바운싱이 없어서, 접점이 튀면 한 번 눌러도 여러 번 센다. 길게 누르고 있어도 더 세지 않는다.

#### Scenario: 튀지 않는 버튼
- **WHEN** "접점이 튀는 시간"을 0으로 두고 버튼을 한 번 눌렀다 뗀다
- **THEN** `PRESS_COUNT:1`과 `LED:ON`이 한 번 나오고 빨간불이 켜진다

#### Scenario: 접점이 튀는 버튼
- **WHEN** 기본값(접점이 튀는 시간 8ms)으로 버튼을 여러 번 눌렀다 뗀다
- **THEN** `PRESS_COUNT`가 누른 횟수보다 많이 올라간다

#### Scenario: 길게 누르기
- **WHEN** 버튼을 2초 동안 누르고 있는다
- **THEN** 누르고 있는 동안에는 `PRESS_COUNT`가 더 올라가지 않는다

#### Scenario: PRESSED를 잘못 맞춤
- **WHEN** "접점이 튀는 시간"을 0으로, `PRESSED`를 LOW로 두고 버튼을 눌렀다 뗀다
- **THEN** 누를 때가 아니라 뗄 때 빨간불이 바뀐다

### Requirement: 경과 시간 측정하기
`millis-elapsed-time`은 보드만으로 `millis()`의 경과 시간을 보여 줘야 한다(MUST). 0.1초마다 `경과 시간: n`을 보내고, 경과 시간이 간격(기본 1000ms) 이상이면 "1초가 지났습니다."를 보낸 뒤 기준 시각을 새로 잡는다. 시리얼 모니터는 9600 baud다.

#### Scenario: 경과 시간이 늘어난다
- **WHEN** 기본값으로 실행한다
- **THEN** `경과 시간: 0`, `경과 시간: 100`, … 이 0.1초마다 나온다

#### Scenario: 1초마다 다시 센다
- **WHEN** 경과 시간이 1000이 된다
- **THEN** "1초가 지났습니다."가 나오고, 다음 줄의 경과 시간은 100이다

#### Scenario: 통신 속도
- **WHEN** 수업을 연다
- **THEN** 시리얼 모니터의 머리에 "9600 baud"가 보인다

#### Scenario: 보드만
- **WHEN** 수업을 연다
- **THEN** 3D 화면에 보드만 있고, 부품 카드는 "UNO 보드" 하나이며 보기 전환과 배선 카드가 없다

### Requirement: 흔들림 없이 한 번만
`button-toggle-debounce`는 읽은 값이 디바운싱 시간(기본 30ms) 동안 그대로일 때만 버튼의 상태로 확정하고, 확정된 상태가 눌림으로 바뀐 순간에만 빨간불을 뒤집어야 한다(MUST). 접점이 튀어도 한 번 누르면 한 번만 바뀐다.

#### Scenario: 접점이 튀어도 한 번
- **WHEN** 기본값(접점이 튀는 시간 8ms)으로 버튼을 세 번 눌렀다 뗀다
- **THEN** `LED:ON`, `LED:OFF`, `LED:ON`이 차례로 한 번씩 나온다

#### Scenario: 길게 누르기
- **WHEN** 버튼을 2초 동안 누르고 있는다
- **THEN** 빨간불은 한 번만 바뀐다

#### Scenario: 디바운싱 시간이 0
- **WHEN** 디바운싱 시간을 0으로 바꾸고 버튼을 여러 번 누른다
- **THEN** 디바운싱 전 스케치처럼 한 번 눌러도 여러 번 바뀌는 때가 있다

#### Scenario: 두 보기의 동작
- **WHEN** 같은 순서로 두 보기에서 각각 누른다
- **THEN** 시리얼 모니터의 줄과 빨간불의 켜짐·꺼짐이 같다

### Requirement: 기다리지 않고 깜빡이기
`millis-interval-blink`는 `delay()` 없이 간격(기본 1000ms)마다 빨간불의 상태를 뒤집고 `LED:ON` 또는 `LED:OFF`를 보내야 한다(MUST). 선택 활동이라 진도에 넣지 않는다.

#### Scenario: 1초마다
- **WHEN** 기본값으로 실행한다
- **THEN** 1초 뒤에 `LED:ON`, 2초 뒤에 `LED:OFF`가 나오고 빨간불이 따라 바뀐다

#### Scenario: 간격 바꾸기
- **WHEN** 간격을 500으로 바꾼다
- **THEN** 스케치에 `const unsigned long interval = 500;`이 보이고 0.5초마다 바뀐다
