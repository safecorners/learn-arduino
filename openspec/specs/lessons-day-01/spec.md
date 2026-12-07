# lessons-day-01 Specification

## Purpose

1일차 "회로와 첫 업로드"를 원본 수업(`day-01.mdx`)의 세 단계대로 3D 실습으로 옮긴다: 코드 없이 LED를 켜고, 첫 스케치를 올리고, 깜빡이는 속도를 바꾼다.

## Requirements

### Requirement: 1일차 수업 구성
1일차 묶음은 원본의 단계 순서대로 수업 3개를 가져야 한다(MUST): `circuit` "전기가 흐르는 길 만들기"(꼬리표 "회로 기초"), `meet` "내 첫 코드 업로드하기"("첫 업로드"), `blink` "깜빡이는 속도 바꾸기"("시간 바꾸기"). 수업마다 원본의 확인 항목 2개가 붙는다.

#### Scenario: 수업과 확인 항목
- **WHEN** 1일차의 세 수업을 차례로 연다
- **THEN** 제목과 꼬리표가 위와 같고, 수업마다 확인 항목이 2개씩 있다

### Requirement: 전기가 흐르는 길 만들기
`circuit` 수업은 스케치 없이, 5V에서 220Ω 저항과 LED를 지나 GND로 돌아오는 회로를 보여 줘야 한다(MUST). 브레드보드 보기는 "5V → 220Ω 저항 → LED의 + 다리, LED의 − 다리 → GND"이고, 모듈 보기는 "신호등 모듈 R → 5V, GND → GND"다. LED는 USB 전원이 켜져 있고 길이 끊기지 않았을 때만 켜진다.

#### Scenario: 처음 열었을 때
- **WHEN** `/lessons/circuit`을 처음 연다
- **THEN** USB 전원이 꺼져 있고 LED와 보드의 전원 LED가 꺼져 있다

#### Scenario: 전원 켜기
- **WHEN** 모든 선이 연결된 상태에서 USB 전원을 켠다
- **THEN** LED(모듈 보기에서는 신호등의 빨간불)와 보드의 전원 LED가 켜진다

#### Scenario: 연결 하나 풀기
- **WHEN** 전원이 켜진 상태에서 5V 선 또는 GND 선을 뺀다
- **THEN** 3D 화면에서 그 선이 사라지고 LED가 꺼진다

#### Scenario: 다시 연결
- **WHEN** 뺀 선을 다시 연결한다
- **THEN** LED가 다시 켜진다

### Requirement: 내 첫 코드 업로드하기
`meet` 수업의 스케치는 기본값에서 원본 `first_upload.ino`와 같아야 한다(MUST). 실행하면 보드의 L LED가 깜빡임 간격(기본 1000ms)마다 켜지고 꺼진다. 보드의 각 부분을 골라 가리켜 보는 기능은 그대로 있다.

#### Scenario: 원본과 같은 스케치
- **WHEN** `/lessons/meet`을 기본값으로 연다
- **THEN** 스케치가 `first_upload.ino`와 같다

#### Scenario: 실행
- **WHEN** 스케치를 실행한다
- **THEN** 보드의 L LED가 1초 켜지고 1초 꺼지기를 되풀이한다

#### Scenario: 보드 둘러보기
- **WHEN** "살펴볼 부분"에서 "USB 포트"를 고른다
- **THEN** 3D 화면에서 보드의 USB 포트를 가리킨다

### Requirement: 깜빡이는 속도 바꾸기
`blink` 수업의 스케치는 기본값에서 원본 `blink_timing.ino`와 같아야 한다(MUST). 켜져 있는 시간(기본 200ms)과 꺼져 있는 시간(기본 800ms)을 따로 바꿀 수 있고, 실행하면 보드의 L LED가 그 시간대로 깜빡인다.

#### Scenario: 원본과 같은 스케치
- **WHEN** `/lessons/blink`를 기본값으로 연다
- **THEN** 스케치가 `blink_timing.ino`와 같다

#### Scenario: 시간을 바꿔 비교
- **WHEN** 두 시간을 모두 500으로 바꾸고 실행한다
- **THEN** L LED가 0.5초씩 켜지고 꺼진다

### Requirement: 깜빡이는 속도 바꾸기의 외부 LED
`blink` 수업의 브레드보드 보기는 13번 핀에 LED와 220Ω 저항을 이은 회로를 보여 줘야 한다(MUST). 이 LED는 보드의 L LED와 함께 깜빡이고, LED 색을 고를 수 있다. LED 색 고르기는 브레드보드 보기에서만 보인다.

#### Scenario: 브레드보드 보기에서 실행
- **WHEN** 브레드보드 보기에서 실행한다
- **THEN** 브레드보드의 LED와 보드의 L LED가 함께 깜빡인다

#### Scenario: 색 고르기
- **WHEN** 브레드보드 보기에서 LED 색을 "파랑"으로 고른다
- **THEN** 브레드보드의 LED가 파란색이 되고 스케치는 바뀌지 않는다

#### Scenario: 보드만 보기
- **WHEN** "보드만"으로 본다
- **THEN** LED 색 고르기가 보이지 않는다
