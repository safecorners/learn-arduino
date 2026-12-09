# lessons-day-05 Specification

## Purpose

5일차 "조건문과 스마트 가로등"의 수업이 무엇을 담고 어떻게 움직이는지 정합니다. 원본은 `docs/10days-arduino/day-05.mdx`입니다.

## Requirements

### Requirement: 5일차 수업 구성
5일차 묶음 "조건문과 스마트 가로등"은 원본의 단계 순서대로 수업 3개를 담아야 한다(MUST): `smart-light-measure` "측정값과 배선 다시 확인하기", `smart-light-condition` "내가 쓸 조건 정하기", `smart-streetlight` "스스로 켜지는 가로등 만들기". 수업의 제목, 꼬리표, 확인 항목은 원본 단계와 같다. 세 수업은 같은 회로를 쓴다.

#### Scenario: 수업과 원본 단계
- **WHEN** 5일차 묶음을 펼친다
- **THEN** "측정값과 배선 다시 확인하기"(준비하기), "내가 쓸 조건 정하기"(조건문), "스스로 켜지는 가로등 만들기"(자동화)가 이 순서로 보인다

#### Scenario: 확인 항목
- **WHEN** `/lessons/smart-streetlight`의 "확인" 탭을 연다
- **THEN** 원본 `streetlight` 단계의 확인 항목 3개가 원본의 문구 그대로 보인다

### Requirement: 센서와 불빛을 함께 놓은 회로
5일차 수업은 조도센서와 신호등의 빨간불을 한 회로에 놓아야 한다(MUST). 조도센서는 5V, GND, A0에, 빨간불은 D11과 GND에 잇는다. 두 보기 모두에서 부품과 점퍼선이 서로 겹치지 않고, 배선 카드와 3D 전선이 하나씩 대응한다.

#### Scenario: 모듈 보기
- **WHEN** `/lessons/smart-light-measure`를 모듈 보기로 열고 카드 표시를 "배선"으로 고른다
- **THEN** 신호등 모듈과 조도센서 모듈이 보드 옆에 따로 놓여 있고, 배선 카드는 D11 ━ 신호등 R, GND ━ 신호등 GND, 5V ━ 조도센서 VCC, GND ━ 조도센서 GND, A0 ━ 조도센서 AO의 5개다

#### Scenario: 브레드보드 보기
- **WHEN** 브레드보드 보기로 바꾼다
- **THEN** 빨간 LED와 220Ω 저항, CdS 광센서와 10kΩ 저항이 브레드보드에 꽂혀 있고 점퍼선 5개가 배선 카드에 적힌 자리에 꽂혀 있다

#### Scenario: GND 핀
- **WHEN** 두 GND 선의 배선 카드를 차례로 누른다
- **THEN** 보드의 서로 다른 GND 핀에 표시가 생긴다

#### Scenario: 부품마다 조작 카드
- **WHEN** 3D 화면의 조도센서를 누른다
- **THEN** 조작 카드의 "이어진 선"에 조도센서로 가는 선 3개가 있고, 주변 밝기와 가림판을 바꿀 수 있다

### Requirement: 측정값과 배선 다시 확인하기
`smart-light-measure`는 `smart_light_measure.ino`와 같은 스케치로 센서값을 읽어 `light:값`을 보내고 빨간불은 꺼 둬야 한다(MUST). 주변 밝기와 가림판을 바꾸며 읽은 값은 측정 기록에 상황별로 모인다. 읽는 간격을 실험 값으로 바꿀 수 있고, 기본값(100ms)에서 스케치는 원본과 같다.

#### Scenario: 실행
- **WHEN** 기본값으로 스케치를 실행한다
- **THEN** 0.1초마다 `light:690` 근처의 값이 나오고, 핀 표시에 D11이 LOW로 나온다

#### Scenario: 가려도 불은 꺼져 있다
- **WHEN** 가림판으로 센서를 다 가린다
- **THEN** 값은 작아지지만 빨간불은 켜지지 않는다

#### Scenario: 다시 측정
- **WHEN** 주변 밝기를 "창가"로 바꾸고 값을 세 번 이상 읽는다
- **THEN** 측정 기록의 "창가에 놓았을 때" 줄에 횟수와 범위가 나온다

### Requirement: 내가 쓸 조건 정하기
`smart-light-condition`은 기준값과 부등호(`<` 또는 `>`)를 고르면 그 조건문이 들어간 스케치를 보여 주고 실행해야 한다(MUST). 스케치는 측정 스케치에 `const int threshold = 기준값;`과 `if (lightValue 부등호 threshold)`의 `if`/`else`를 더한 것이다. 조건이 참이면 빨간불을 켜고 아니면 끈다. 측정 기록은 기준값이 평소 밝기와 가렸을 때의 범위 사이에 있는지 알려 준다.

#### Scenario: 고른 조건이 스케치에 들어간다
- **WHEN** 기준값을 400으로, 부등호를 `>`로 바꾼다
- **THEN** 스케치에 `const int threshold = 400;`과 `if (lightValue > threshold) {`가 보이고, 바뀐 줄이 강조된다

#### Scenario: 가리면 켜진다
- **WHEN** 기본값(500, `<`)으로 실행하고 가림판으로 센서를 다 가린다
- **THEN** 빨간불이 켜지고 핀 표시의 D11이 HIGH가 된다

#### Scenario: 치우면 꺼진다
- **WHEN** 가림판을 치운다
- **THEN** 빨간불이 꺼진다

#### Scenario: 부등호를 반대로
- **WHEN** 부등호를 `>`로 바꾼다
- **THEN** 가리지 않았을 때 빨간불이 켜지고, 가리면 꺼진다

#### Scenario: 기준값의 근거
- **WHEN** 평소 밝기와 가렸을 때의 값을 세 번 이상씩 읽었고 기준값이 500이다
- **THEN** 측정 기록이 기준값이 두 범위 사이에 있다고 알려 준다

### Requirement: 스스로 켜지는 가로등 만들기
`smart-streetlight`는 `smart_streetlight.ino`와 같은 스케치로 센서값이 기준값보다 작으면 빨간불을 켜고 아니면 꺼야 한다(MUST). 시리얼 모니터에는 `light:값`과 `threshold:기준값`이 탭으로 나뉘어 한 줄에 나온다. 기준값과 부등호를 실험 값으로 바꿀 수 있고, 기본값(500, `<`)에서 스케치는 원본과 같다.

#### Scenario: 가리면 켜지고 치우면 꺼진다
- **WHEN** 기본값으로 실행하고 가림판으로 센서를 다 가렸다가 치운다
- **THEN** 가린 동안 빨간불이 켜지고, 치우면 꺼진다

#### Scenario: 빛을 비추면 꺼진 채로 있다
- **WHEN** 주변 밝기를 "손전등"으로 바꾼다
- **THEN** 빨간불은 꺼진 채로 있다

#### Scenario: 시리얼 줄
- **WHEN** 가린 채로 실행 중이다
- **THEN** 시리얼 모니터에 `light:194`와 `threshold:500`이 탭으로 나뉜 한 줄로 나온다

#### Scenario: 실행 줄
- **WHEN** 가린 채로 실행 중이다
- **THEN** 실행 줄이 `if` 줄 다음에 `digitalWrite(redPin, HIGH);`를 지나고, 치우면 `digitalWrite(redPin, LOW);`를 지난다

#### Scenario: 기준 근처에서 흔들린다
- **WHEN** 가림판을 50%로 두고 실행한다
- **THEN** 센서값이 500을 오가고 빨간불이 켜졌다 꺼졌다 한다

#### Scenario: 기준값이 범위 밖
- **WHEN** 기준값을 100으로 바꾼다
- **THEN** 가려도 빨간불이 켜지지 않는다

#### Scenario: 두 보기의 동작
- **WHEN** 같은 실험 값으로 두 보기에서 각각 실행한다
- **THEN** 시리얼 모니터의 값과 빨간불의 켜짐·꺼짐이 같다
