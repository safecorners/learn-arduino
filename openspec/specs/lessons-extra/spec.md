# lessons-extra Specification

## Purpose

"더 해 보기" 묶음의 수업이 무엇을 담고 어떻게 움직이는지 정합니다. 원본 수업(`10days-arduino`)에는 없는 선택 활동입니다.

## Requirements

### Requirement: 더 해 보기 수업 구성
"더 해 보기" 묶음은 원본 수업에 없는 선택 활동을 담아야 한다(MUST): `knob` "노브로 밝기 조절", `parking-light` "거리에 따라 바뀌는 주차 신호등"의 순서다. 이 묶음의 수업은 진도에 넣지 않는다.

#### Scenario: 묶음의 수업
- **WHEN** 수업 목록에서 "더 해 보기"를 펼친다
- **THEN** "노브로 밝기 조절", "거리에 따라 바뀌는 주차 신호등"이 이 순서로 1, 2번으로 보이고 둘 다 "선택" 표시가 있다

#### Scenario: 마지막 수업
- **WHEN** `/lessons/parking-light`를 연다
- **THEN** 위쪽 바의 "다음"을 누를 수 없다

### Requirement: 주차 신호등의 회로
`parking-light`는 초음파 센서(VCC 5V, Trig D2, Echo D3, GND)와 신호등(R D11, Y D12, G D13, GND)을 함께 이어야 한다(MUST). 5V는 센서만 쓰므로 전원 레일 없이 점퍼선 8개로 잇는다. 모듈 보기에서 센서는 보드와 신호등 모듈을 가리지 않는 자리에 선다.

#### Scenario: 모듈 보기
- **WHEN** `/lessons/parking-light`를 연다
- **THEN** 모듈 보기로 열리고 부품 카드에 "UNO 보드", "신호등 모듈", "초음파 센서"가 있다
- **AND** 이름표를 "배선"으로 고르면 배선 카드가 여덟 장이다

#### Scenario: 브레드보드 보기
- **WHEN** 브레드보드 보기로 바꾼다
- **THEN** 센서와 LED 세 개, 저항 세 개가 한 브레드보드에 꽂혀 있고 점퍼선은 여덟 개다

### Requirement: 거리에 따라 불빛 고르기
`parking-light`는 측정한 거리가 `nearDistance`보다 작으면 빨강, 그렇지 않고 `farDistance`보다 작으면 노랑, 그 밖에는 초록을 켜고 나머지 두 불빛은 꺼야 한다(MUST). 한 번에 한 불빛만 켜진다. 측정값은 `distance:`와 소수 첫째 자리까지 시리얼로 보낸다. 거리는 3D의 책을 끌거나 초음파 센서의 조작 카드에서 바꾼다.

#### Scenario: 가까울 때
- **WHEN** 기본값(15, 30)으로 실행하고 책을 10cm에 둔다
- **THEN** 빨간불만 켜진다

#### Scenario: 중간일 때
- **WHEN** 책을 20cm에 둔다
- **THEN** 노란불만 켜진다

#### Scenario: 멀 때
- **WHEN** 책을 40cm에 둔다
- **THEN** 초록불만 켜지고 보드의 L LED도 함께 켜진다

#### Scenario: 경계
- **WHEN** 책을 30cm에 둔다
- **THEN** 측정값이 29.7cm쯤이라 `farDistance` 30보다 작아서 노란불이 켜진다

#### Scenario: 실행 중에 책 옮기기
- **WHEN** 실행 중에 책을 끌어 센서에서 멀리 옮긴다
- **THEN** 스케치를 다시 실행하지 않아도 불빛이 초록으로 바뀐다

### Requirement: 응답이 없을 때의 불빛
`parking-light`는 초음파의 응답이 없으면 세 불빛을 모두 끄고 `NO_ECHO`를 보내야 한다(MUST). 응답 없음은 거리 0cm가 아니므로 빨간불을 켜지 않는다.

#### Scenario: 책을 치움
- **WHEN** 노란불이 켜진 동안 책을 "치움"으로 바꾼다
- **THEN** 세 불빛이 모두 꺼지고 시리얼 모니터에 `NO_ECHO`가 나온다

#### Scenario: 다시 마주 봄
- **WHEN** 책을 다시 "마주 봄"으로 바꾼다
- **THEN** 거리에 맞는 불빛이 다시 켜진다

### Requirement: 두 기준 거리
`nearDistance`(5~45cm, 기본 15)와 `farDistance`(10~50cm, 기본 30)는 스케치 값이어야 하고(MUST), `nearDistance`는 늘 `farDistance`보다 작아야 한다(MUST). 한쪽을 바꿔 다른 쪽을 넘어가면 다른 쪽이 1cm 차이로 밀린다. 실행 중에 바꾸면 바로 반영된다. 두 기준 거리는 불빛을 고르는 값이라 신호등의 조작 카드에도 있다.

#### Scenario: 스케치 값
- **WHEN** 수업 패널의 "스케치 값"을 본다
- **THEN** "빨강 기준 nearDistance", "노랑 기준 farDistance", "측정 간격"이 있다

#### Scenario: 신호등의 카드
- **WHEN** 3D 화면의 신호등을 누른다
- **THEN** 조작 카드에 "빨강 기준 nearDistance"와 "노랑 기준 farDistance"가 있고 측정 간격은 없다
- **AND** 초음파 센서의 조작 카드에는 측정 간격이 거리, 책, 공기 온도와 함께 있다

#### Scenario: 맞물림
- **WHEN** `nearDistance`를 45로 올린다
- **THEN** `farDistance`가 46이 되고 스케치의 두 상수도 45, 46으로 바뀐다

#### Scenario: 실행 중에 기준 바꾸기
- **WHEN** 책이 20cm에 있고 노란불이 켜진 동안 `nearDistance`를 25로 올린다
- **THEN** 빨간불로 바뀐다

#### Scenario: 카드에서 기준 바꾸기
- **WHEN** 책이 20cm에 있고 노란불이 켜진 동안 신호등의 조작 카드에서 `nearDistance`를 25로 올린다
- **THEN** 빨간불로 바뀌고 "스케치 값"의 `nearDistance`도 25가 된다
