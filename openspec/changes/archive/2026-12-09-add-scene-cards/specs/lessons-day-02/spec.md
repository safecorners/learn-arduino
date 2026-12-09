# Spec Delta

## MODIFIED Requirements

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
