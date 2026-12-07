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
