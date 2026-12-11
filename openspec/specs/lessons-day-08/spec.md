# lessons-day-08 Specification

## Purpose

8일차 "millis()와 신호등"의 수업이 무엇을 담고 어떻게 움직이는지 정합니다. 원본은 `docs/10days-arduino/day-08.mdx`입니다.

## Requirements

### Requirement: 8일차 수업 구성
8일차 묶음 "millis()와 신호등"은 원본의 단계 순서대로 수업 3개를 담아야 한다(MUST): `millis-concept` "millis()와 경과 시간 이해하기", `millis-traffic-red` "기본 · 빨간불을 1초마다 바꾸기", `millis-traffic-independent` "세 불빛을 각자의 간격으로 깜빡이기"(원본의 단계 제목). 확인 항목은 원본 단계와 같고, 두 스케치는 기본값에서 원본 스케치와 같다. 세 수업 모두 진도에 들어간다.

#### Scenario: 원본과 같은 스케치
- **WHEN** 두 스케치 수업의 스케치를 기본값으로 "복사"한다
- **THEN** 복사한 글이 원본 `millis_traffic_red.ino`, `millis_traffic_independent.ino`와 같다

#### Scenario: 진도
- **WHEN** 진도를 본다
- **THEN** 전체 수는 24이다

### Requirement: 경과 시간 이해하기
`millis-concept`는 스케치 없이 시간 띠에서 불을 켠 시각과 지금 시각을 움직여 경과 시간을 보여 줘야 한다(MUST). 빨간불은 경과 시간이 기다릴 시간보다 짧은 동안만 켜져 있다. 지금 시각은 켠 시각보다 앞설 수 없다. 불을 켠 시각과 기다릴 시간은 수업 패널의 "실험 값"에 있고, 시간 띠의 조작 카드에는 불을 켠 시각, 지금 시각, 기다릴 시간이 모두 있다.

#### Scenario: 1500ms 지남
- **WHEN** 켠 시각 5000ms, 지금 시각 6500ms로 둔다
- **THEN** 시간 띠에 `now − changedAt = 1500ms`가 보이고 빨간불이 켜져 있다
- **AND** 지금 시각을 8000ms로 옮기면 빨간불이 꺼진다

#### Scenario: 시간 띠의 카드
- **WHEN** 3D 화면의 시간 띠를 누른다
- **THEN** 조작 카드에 불을 켠 시각 `changedAt`, 지금 시각 `now`, 기다릴 시간이 있다
- **AND** 수업 패널의 "실험 값"에는 불을 켠 시각과 기다릴 시간이 그대로 있다

#### Scenario: 카드의 기본값
- **WHEN** 켠 시각을 8000ms, 지금 시각을 9000ms로 옮긴 뒤 시간 띠의 조작 카드에서 "기본값"을 누른다
- **THEN** 한 번에 켠 시각 5000ms, 지금 시각 6500ms, 기다릴 시간 3000ms가 된다

#### Scenario: 카드에서 기다릴 시간 바꾸기
- **WHEN** 켠 시각 5000ms, 지금 시각 6500ms에서 시간 띠의 조작 카드로 기다릴 시간을 1000ms로 줄인다
- **THEN** 빨간불이 꺼지고 수업 패널의 기다릴 시간도 1000ms가 된다

### Requirement: 빨간불을 1초마다 바꾸기
`millis-traffic-red`는 신호등 R을 D13에 잇고, 켠 상태로 시작해 `interval`마다 켜짐과 꺼짐을 바꾸며 바뀔 때마다 `changed at(ms):<시각>`을 보내야 한다(MUST).

#### Scenario: 1초 간격
- **WHEN** 기본값으로 3.5초 동안 실행한다
- **THEN** 빨간불이 1, 2, 3초에 바뀌고, 시리얼에 `changed at(ms):1000`, `changed at(ms):2000`, `changed at(ms):3000`이 나온다

### Requirement: 세 불빛을 각자의 간격으로
`millis-traffic-independent`는 R-D13, Y-D12, G-D11을 각자의 간격으로 뒤집어야 한다(MUST). 한 불빛의 간격을 바꿔도 다른 불빛의 간격은 그대로다.

#### Scenario: 원본의 표
- **WHEN** 기본값(500, 1000, 1500ms)으로 실행한다
- **THEN** 0.5초에 빨강만, 1초에 노랑만, 1.5초에 셋 다, 2초에 초록만, 3초에 노랑만 켜져 있다

#### Scenario: 빨강만 바꾸기
- **WHEN** 빨강의 간격을 2000ms로 바꾼다
- **THEN** 노랑과 초록은 1초와 1.5초마다 그대로 바뀐다
