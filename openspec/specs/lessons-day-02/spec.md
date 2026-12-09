# lessons-day-02 Specification

## Purpose

2일차 "코드로 신호등 켜기"를 원본 수업(`day-02.mdx`)의 세 단계대로 3D 실습으로 옮긴다: 빨간불 하나를 코드로 켜고 끄고, 세 불빛에 순서를 주고, 순서와 시간을 바꿔 나만의 패턴을 만든다.

## Requirements

### Requirement: 2일차 수업 구성
2일차 묶음 "코드로 신호등 켜기"는 원본의 단계 순서대로 수업 3개를 가져야 한다(MUST): `traffic-red-blink` "빨간불부터 제어하기"(꼬리표 "디지털 출력"), `traffic-sequence` "세 가지 불빛에 순서 주기"("순차 실행"), `traffic-pattern` "나만의 신호 패턴 만들기"("직접 바꾸기"). 수업마다 원본의 확인 항목 2개가 붙는다. 세 수업은 모듈 보기와 브레드보드 보기를 모두 지원하고, 보기를 고른 적이 없으면 모듈 보기로 연다.

#### Scenario: 수업과 확인 항목
- **WHEN** 2일차의 세 수업을 차례로 연다
- **THEN** 제목과 꼬리표가 위와 같고, 수업마다 확인 항목이 2개씩 있다

#### Scenario: 첫 보기
- **WHEN** 보기를 고른 적이 없는 브라우저로 `/lessons/traffic-red-blink`를 연다
- **THEN** 신호등 모듈이 보이는 모듈 보기로 열린다

### Requirement: 빨간불부터 제어하기
`traffic-red-blink` 수업의 스케치는 기본값에서 원본 `traffic_red_blink.ino`와 같아야 한다(MUST). 회로는 신호등의 R을 D11에, GND를 GND에 잇는다. 실행하면 빨간불이 켜져 있는 시간(기본 1000ms)만큼 켜지고 꺼져 있는 시간(기본 1000ms)만큼 꺼지기를 되풀이하고, 두 시간은 따로 바꿀 수 있다.

#### Scenario: 원본과 같은 스케치
- **WHEN** `/lessons/traffic-red-blink`를 기본값으로 연다
- **THEN** 스케치가 `traffic_red_blink.ino`와 같다

#### Scenario: 배선
- **WHEN** 모듈 보기에서 카드 표시를 "배선"으로 고른다
- **THEN** 배선 카드는 "D11 ━ 신호등 R"과 "GND ━ 신호등 GND"의 2개다

#### Scenario: 실행
- **WHEN** 기본값으로 실행한다
- **THEN** 빨간불이 1초 켜지고 1초 꺼지기를 되풀이하고, 핀 표시에 D11이 HIGH와 LOW로 번갈아 나온다

#### Scenario: 시간 바꾸기
- **WHEN** 켜져 있는 시간을 300으로 바꾸고 실행한다
- **THEN** 스케치의 첫 `delay`가 `delay(300);`이 되고 빨간불이 0.3초씩 켜진다

### Requirement: 세 가지 불빛에 순서 주기
`traffic-sequence` 수업의 스케치는 기본값에서 원본 `traffic_sequence.ino`와 같아야 한다(MUST). 회로는 신호등의 R·Y·G를 D11·D12·D13에, GND를 GND에 잇는다. 실행하면 빨강(기본 3000ms), 초록(3000ms), 노랑(1000ms)이 이 순서로 한 번에 하나씩 켜지기를 되풀이한다. 세 시간은 따로 바꿀 수 있고, 스케치 첫 줄의 주석은 바꾼 시간을 초 단위로 따라간다.

#### Scenario: 원본과 같은 스케치
- **WHEN** `/lessons/traffic-sequence`를 기본값으로 연다
- **THEN** 스케치가 `traffic_sequence.ino`와 같다

#### Scenario: 배선
- **WHEN** 모듈 보기에서 카드 표시를 "배선"으로 고른다
- **THEN** 배선 카드는 D11 ━ 신호등 R, D12 ━ 신호등 Y, D13 ━ 신호등 G, GND ━ 신호등 GND의 4개다

#### Scenario: 실행 순서
- **WHEN** 기본값으로 실행한다
- **THEN** 빨간불 3초, 초록불 3초, 노란불 1초가 차례로 켜지고, 어느 순간에도 불빛은 하나만 켜져 있다

#### Scenario: 시간과 주석
- **WHEN** 빨간불 시간을 1000으로 바꾼다
- **THEN** 스케치 첫 줄의 주석이 "빨강 1초 → 초록 3초 → 노랑 1초"가 된다

#### Scenario: 13번 핀과 L LED
- **WHEN** 실행 중에 초록불이 켜진다
- **THEN** 보드의 L LED도 함께 켜진다

### Requirement: 초록불을 끄지 않으면
`traffic-sequence` 수업은 초록불을 끄는 줄을 뺀 스케치를 실행해 볼 수 있어야 한다(MUST). 줄을 빼면 스케치에서 `digitalWrite(greenPin, LOW);`가 사라지고, 실행하면 초록불이 꺼지지 않아 다른 불빛과 함께 켜진다. 기본값은 그 줄이 있는 원본 스케치다.

#### Scenario: 줄 빼기
- **WHEN** "초록불 끄는 줄"을 "빼기"로 고른다
- **THEN** 스케치에 `digitalWrite(greenPin, LOW);`가 없고 나머지 줄은 그대로다

#### Scenario: 함께 켜지는 불빛
- **WHEN** 줄을 뺀 채로 실행한다
- **THEN** 초록불이 켜진 뒤로는 꺼지지 않고, 노란불이 켜질 때와 다음 바퀴에서 빨간불이 켜질 때 초록불도 함께 켜져 있다

#### Scenario: 다시 넣기
- **WHEN** "넣기"로 되돌린다
- **THEN** 스케치가 다시 `traffic_sequence.ino`와 같다

### Requirement: 나만의 신호 패턴 만들기
`traffic-pattern` 수업은 불빛이 켜지는 순서(여섯 가지 가운데 하나), 불빛마다 켜져 있는 시간, 모든 불빛이 쉬는 시간을 고르면 그대로 스케치를 만들어 줘야 한다(MUST). 회로는 `traffic-sequence`와 같다. 스케치는 실행하고 복사할 수 있고, 기본값(빨강 3초 → 초록 3초 → 노랑 1초, 쉬지 않음)의 `setup()`과 `loop()`는 `traffic_sequence.ino`와 같다.

#### Scenario: 기본값
- **WHEN** `/lessons/traffic-pattern`을 기본값으로 연다
- **THEN** 스케치의 핀 이름 선언부터 끝까지가 `traffic_sequence.ino`의 같은 부분과 같다

#### Scenario: 순서 바꾸기
- **WHEN** 순서를 "초록 → 노랑 → 빨강"으로 고르고 실행한다
- **THEN** 스케치의 `loop()`에 초록, 노랑, 빨강의 "켜기, 기다리기, 끄기" 묶음이 이 순서로 놓이고, 불빛도 이 순서로 켜진다

#### Scenario: 쉬는 시간
- **WHEN** 쉬는 시간을 넣고 500으로 정한 뒤 실행한다
- **THEN** `loop()`의 끝에 `delay(500);`이 생기고, 마지막 불빛이 꺼진 뒤 0.5초 동안 모든 불빛이 꺼져 있다

#### Scenario: 계획 주석
- **WHEN** 순서를 "초록 → 노랑 → 빨강"으로 고르고 쉬는 시간 500을 넣는다
- **THEN** 스케치 맨 위의 주석에 "초록 3초 → 노랑 1초 → 빨강 3초"와 "모두 쉬는 시간: 0.5초"가 보인다

#### Scenario: 복사
- **WHEN** 값을 바꾼 뒤 "복사"를 누른다
- **THEN** 클립보드의 스케치에 고른 순서와 시간이 들어 있고 `{{`가 없다

#### Scenario: 끝낸 수업
- **WHEN** 스케치를 한 번 실행한다
- **THEN** 수업이 끝낸 수업으로 표시된다
