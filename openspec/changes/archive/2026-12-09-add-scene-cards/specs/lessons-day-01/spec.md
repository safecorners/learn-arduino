# Spec Delta

## MODIFIED Requirements

### Requirement: 내 첫 코드 업로드하기
`meet` 수업의 스케치는 기본값에서 원본 `first_upload.ino`와 같아야 한다(MUST). 실행하면 보드의 L LED가 깜빡임 간격(기본 1000ms)마다 켜지고 꺼진다. 보드의 각 부분(L LED, 마이크로컨트롤러, USB 포트, 전원 잭, 디지털 핀, 아날로그 입력, 전원 핀, 리셋 버튼)은 3D 화면의 설명 카드로 가리키고, 카드를 누르면 그 부분의 설명을 읽을 수 있다.

#### Scenario: 원본과 같은 스케치
- **WHEN** `/lessons/meet`을 기본값으로 연다
- **THEN** 스케치가 `first_upload.ino`와 같다

#### Scenario: 실행
- **WHEN** 스케치를 실행한다
- **THEN** 보드의 L LED가 1초 켜지고 1초 꺼지기를 되풀이한다

#### Scenario: 보드 둘러보기
- **WHEN** 3D 화면에서 "USB 포트" 카드를 누른다
- **THEN** 조작 카드에 USB 포트의 설명이 나오고, 3D 화면에서 보드의 USB 포트 둘레에 표시가 생긴다

#### Scenario: 살펴볼 부분 고르기는 없다
- **WHEN** `/lessons/meet`의 수업 패널을 본다
- **THEN** "스케치 값"에 깜빡임 간격만 있다

### Requirement: 깜빡이는 속도 바꾸기의 외부 LED
`blink` 수업의 브레드보드 보기는 13번 핀에 LED와 220Ω 저항을 이은 회로를 보여 줘야 한다(MUST). 이 LED는 보드의 L LED와 함께 깜빡이고, LED의 조작 카드에서 색을 고를 수 있다. 외부 LED가 없는 "보드만" 보기에는 LED 색 고르기가 없다.

#### Scenario: 브레드보드 보기에서 실행
- **WHEN** 브레드보드 보기에서 실행한다
- **THEN** 브레드보드의 LED와 보드의 L LED가 함께 깜빡인다

#### Scenario: 색 고르기
- **WHEN** 브레드보드 보기에서 "LED와 저항" 카드를 누르고 조작 카드에서 LED 색을 "파랑"으로 고른다
- **THEN** 브레드보드의 LED가 파란색이 되고 스케치는 바뀌지 않는다

#### Scenario: 보드만 보기
- **WHEN** "보드만"으로 본다
- **THEN** 부품 카드는 "UNO 보드"와 "L LED"이고, LED 색 고르기는 어디에도 보이지 않는다
