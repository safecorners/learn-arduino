# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: 3D 전선과 배선 표의 일치`
- TO: `### Requirement: 3D 전선과 배선 카드의 일치`

## MODIFIED Requirements

### Requirement: 보기 전환
보기를 둘 이상 지원하는 수업에서는 3D 화면의 도구 막대에 보기 전환이 보여야 한다(MUST). 보기를 바꾸면 3D 부품과 전선, 부품 카드와 배선 카드가 그 보기의 것으로 바뀐다. 실행 중이던 스케치는 멈추고, 실험 값은 그대로다.

#### Scenario: 전환
- **WHEN** 모듈 보기에서 "브레드보드"를 누른다
- **THEN** 3D 화면에 브레드보드와 낱개 부품이 보이고, 부품 카드와 배선 카드가 브레드보드 회로의 것으로 바뀐다

#### Scenario: 실행 중 전환
- **WHEN** 스케치가 실행 중일 때 보기를 바꾼다
- **THEN** 실행이 멈추고 실험 값은 바뀌지 않는다

#### Scenario: 보기가 하나뿐인 수업
- **WHEN** `/lessons/meet` 또는 `/lessons/servo`를 연다
- **THEN** 보기 전환이 보이지 않는다

### Requirement: 부품이 없는 보기
어떤 보기에서 보드에 이을 부품이 없으면, 그 보기는 보드만 크게 보여 주고 전환 단추의 이름은 "보드만"이어야 한다(MUST). 이때 카드 표시에 "배선"이 없다.

#### Scenario: 보드만 쓰는 보기
- **WHEN** `/lessons/blink`를 "보드만"으로 본다
- **THEN** 보드만 크게 보이고, 카드 표시에 "부품"과 "숨김"만 있다

### Requirement: 3D 전선과 배선 카드의 일치
배선 카드는 지금 보기의 3D 전선과 하나씩 대응해야 한다(MUST). 카드마다 보드 핀, 전선 색, 연결할 곳을 보여 주고, 카드를 고르면 그 선이 하는 일을 보여 주며 3D 화면에서 그 보드 핀을 가리킨다. 부품의 조작 카드에는 그 부품에 이어진 선이 같은 내용으로 나온다. 5V 선은 빨강, GND 선은 검정이다.

#### Scenario: 전선 수
- **WHEN** 회로를 선언한 수업에서 카드 표시를 "배선"으로 고른다
- **THEN** 배선 카드의 수가 3D 화면의 점퍼선 수와 같다

#### Scenario: 핀 가리키기
- **WHEN** 5V 선의 배선 카드를 누른다
- **THEN** 3D 화면의 보드 5V 핀에 표시가 생긴다

#### Scenario: 전원 선 색
- **WHEN** 5V와 GND에 이어지는 전선을 본다
- **THEN** 5V 선은 빨강, GND 선은 검정이고, 배선 카드의 선 색도 같다

#### Scenario: 부품에 이어진 선
- **WHEN** `/lessons/smart-streetlight`에서 조도센서의 조작 카드를 연다
- **THEN** "이어진 선"에 조도센서로 가는 선 3개만 있고, 신호등으로 가는 선은 없다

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
- **WHEN** 브레드보드 보기에서 카드 표시를 "배선"으로 고른다
- **THEN** GND 선의 카드는 하나이고 "GND ━ GND 레일 (−)"이다

#### Scenario: 수업을 옮겨도 같은 자리
- **WHEN** 브레드보드 보기로 `traffic-red-blink`에서 `traffic-sequence`로 옮긴다
- **THEN** 빨간 LED와 그 저항, 빨간불의 신호선, GND 선은 같은 구멍에 있고 노랑과 초록의 부품이 더해진다

#### Scenario: 전원에 바로 이은 회로는 그대로
- **WHEN** `/lessons/circuit`을 브레드보드 보기로 본다
- **THEN** 전과 같이 5V 선과 GND 선 2개가 레일을 거치지 않고 LED 회로에 바로 꽂혀 있다
