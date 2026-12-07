# Spec Delta

## ADDED Requirements

### Requirement: PWM 핀 표시
스케치가 `analogWrite`로 값을 쓴 핀은, 핀 표시에 0~255의 값과 켜져 있는 시간의 비율(%)이 함께 나와야 한다(MUST). 그 핀의 막대는 한 줄로 채우는 대신 켜진 구간과 꺼진 구간이 번갈아 나오는 모습으로 비율을 보여 준다.

#### Scenario: 값과 비율
- **WHEN** 스케치가 11번 핀에 100을 쓴다
- **THEN** 핀 표시에 "D11 PWM 100 · 39%"가 나온다

#### Scenario: 끝 값
- **WHEN** 스케치가 0 또는 255를 쓴다
- **THEN** 핀 표시가 "PWM 0 · 0%" 또는 "PWM 255 · 100%"이고, 막대가 모두 꺼지거나 모두 켜진 모습이다

#### Scenario: 디지털 핀
- **WHEN** 스케치가 `digitalWrite`로 핀을 켠다
- **THEN** 핀 표시는 전과 같이 "HIGH"와 한 줄로 찬 막대다

### Requirement: 긴 줄 줄바꿈
스케치 창은 창보다 긴 줄을 옆으로 넘기지 않고 창 너비에서 줄을 바꿔 보여 줘야 한다(MUST). 이어지는 줄은 들여 써서 새 줄과 구별되고, 줄 번호는 줄마다 하나다. 한글은 낱말 사이에서만 줄을 바꾼다. "복사"한 스케치에는 보이는 줄바꿈이 들어가지 않는다.

#### Scenario: 긴 for 줄
- **WHEN** 1440px 너비에서 `/lessons/pwm-fade-up`을 연다
- **THEN** `for (int brightness = 0; brightness <= 255; brightness += 5) {`가 끝까지 보이고, 스케치 창에 가로 스크롤이 없다

#### Scenario: 줄 번호
- **WHEN** 긴 줄이 두 줄로 보인다
- **THEN** 그 줄의 번호는 하나이고, 다음 줄의 번호가 이어진다

#### Scenario: 실행 줄
- **WHEN** 줄을 바꿔 보여 주는 줄이 실행 중인 줄이 된다
- **THEN** 그 줄 전체(두 줄 모두)가 강조된다

#### Scenario: 복사
- **WHEN** 긴 줄이 있는 스케치를 "복사"한다
- **THEN** 클립보드의 스케치는 원본과 같고, 긴 줄은 한 줄이다
