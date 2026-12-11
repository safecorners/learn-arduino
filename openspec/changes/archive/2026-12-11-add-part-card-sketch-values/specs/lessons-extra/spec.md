## MODIFIED Requirements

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
