# Spec Delta

## ADDED Requirements

### Requirement: 7일차 선택 활동: 서보
7일차 묶음은 필수 수업 뒤에 원본의 선택 활동(서보 예제 셋)을 "선택" 수업으로 담아야 한다(MUST): `servo` "서보모터로 움직임 만들기"(`servo_test.ino`), `light-servo-map` "조도센서로 서보 각도 바꾸기"(`light_servo_map.ino`), `servo-gate` "거리로 서보 차단기 움직이기"(`servo_gate.ino`). 세 수업은 진도에 넣지 않고, 원본의 확인 항목을 하나씩 나눠 갖는다. 스케치는 기본값에서 원본 스케치와 같다. 서보의 신호선은 D9이고, 전원은 건전지 팩(AA 4개, 6V)에서 받으며 건전지 팩의 −를 보드 GND와 잇는다.

#### Scenario: 원본과 같은 스케치
- **WHEN** 세 수업의 스케치를 기본값으로 "복사"한다
- **THEN** 복사한 글이 원본 `servo_test.ino`, `light_servo_map.ino`, `servo_gate.ino`와 같다

#### Scenario: 진도에 넣지 않음
- **WHEN** 진도를 본다
- **THEN** 전체 수는 21이고, 서보 수업을 끝내도 바뀌지 않는다

### Requirement: 서보 단독 테스트
`servo`는 `attach()` 뒤에 가운데 각도로 간 다음, 작은 각도 → 가운데 → 큰 각도를 1초씩 되풀이해야 한다(MUST). 세 각도와 기다리는 시간은 스케치 값이다. 서보의 팔은 1초에 600°쯤의 빠르기로 명령한 각도를 따라가고, 각도판과 핀 표시에 지금 각도가 보인다.

#### Scenario: 30° → 90° → 150°
- **WHEN** 기본값으로 실행한다
- **THEN** 서보가 90°에서 시작해 30°, 90°, 150°를 1초씩 되풀이하고, 핀 표시는 `D9 30° · 0.85 ms`처럼 각도와 펄스 길이를 보여 준다

### Requirement: 조도센서로 서보 각도 바꾸기
`light-servo-map`은 0.1초마다 A0를 읽어 `map(lightValue, lightMin, lightMax, minAngle, maxAngle)`과 `constrain()`으로 각도를 정하고 `light:값,angle:각도`를 보내야 한다(MUST). `map()`은 아두이노처럼 정수로 계산해 소수점 아래를 버린다. `lightMin`은 `lightMax`보다 작아야 하고, 방향을 바꾸려면 `map()`의 마지막 두 인수를 바꾼다.

#### Scenario: 범위 바꾸기
- **WHEN** 센서값이 512일 때 기본값(0~1023 → 30~150°)으로 실행한다
- **THEN** 각도는 90°이다
- **AND** `lightMin`을 300, `lightMax`를 700으로 바꾸고 센서값이 800이면 `map()`의 결과는 180이지만 `constrain()` 때문에 150°가 된다

### Requirement: 거리로 서보 차단기 움직이기
`servo-gate`는 0.2초마다 거리를 재서 기준 거리보다 가까우면 열림 각도, 아니면 닫힘 각도로 서보를 움직이고 거리를 보내야 한다(MUST). 응답이 없으면 `NO_ECHO`를 보내고 서보는 마지막 위치를 지킨다. 시작할 때는 닫힘 각도다.

#### Scenario: 열고 닫기
- **WHEN** 책을 20cm에 두고 실행한 뒤 40cm로 옮긴다
- **THEN** 차단기가 90°로 열렸다가 30°로 닫힌다

#### Scenario: 응답 없음
- **WHEN** 차단기가 열린 뒤 책을 치운다
- **THEN** `NO_ECHO`가 나오고 차단기는 열린 채로 있다
