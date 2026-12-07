# Spec Delta

## ADDED Requirements

### Requirement: 브레드보드의 공통 GND 레일
브레드보드 보기에서 신호 핀에 이은 신호등은 불빛마다 LED와 220Ω 저항을 꽂고, 저항의 다른 쪽 다리를 모두 GND 레일(−)에 꽂아야 한다(MUST). 레일은 점퍼선 하나로 보드의 GND에 잇는다. 그래서 보드로 가는 점퍼선은 불빛마다 신호선 하나와 GND 선 하나이고, 그 수는 모듈 보기와 같다.

#### Scenario: 세 불빛
- **WHEN** `/lessons/traffic-sequence`를 브레드보드 보기로 본다
- **THEN** 빨강, 노랑, 초록 LED 3개와 220Ω 저항 3개가 꽂혀 있고, 점퍼선은 D11, D12, D13, GND의 4개다

#### Scenario: 불빛 하나
- **WHEN** `/lessons/traffic-red-blink`를 브레드보드 보기로 본다
- **THEN** 빨간 LED 하나와 220Ω 저항 하나가 꽂혀 있고, 점퍼선은 D11과 GND의 2개다
- **AND** 저항의 한쪽 다리와 GND 선이 GND 레일에 꽂혀 있다

#### Scenario: 배선 표의 GND 줄
- **WHEN** 브레드보드 보기에서 배선 탭을 본다
- **THEN** GND 줄은 하나이고 연결할 곳이 "GND 레일 (−)"이다

#### Scenario: 수업을 옮겨도 같은 자리
- **WHEN** 브레드보드 보기로 `traffic-red-blink`에서 `traffic-sequence`로 옮긴다
- **THEN** 빨간 LED와 그 저항, 빨간불의 신호선, GND 선은 같은 구멍에 있고 노랑과 초록의 부품이 더해진다

#### Scenario: 전원에 바로 이은 회로는 그대로
- **WHEN** `/lessons/circuit`을 브레드보드 보기로 본다
- **THEN** 전과 같이 5V 선과 GND 선 2개가 레일을 거치지 않고 LED 회로에 바로 꽂혀 있다
