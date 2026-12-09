# lessons-day-07 Specification

## Purpose

7일차 "초음파 센서와 부저"의 수업이 무엇을 담고 어떻게 움직이는지 정합니다. 원본은 `docs/10days-arduino/day-07.mdx`입니다.

## Requirements

### Requirement: 7일차 수업 구성
7일차 묶음 "초음파 센서와 부저"는 원본의 필수 단계 순서대로 수업 3개를 담아야 한다(MUST): `sonar` "초음파 센서로 거리 재기", `active-buzzer` "능동부저로 신호 보내기", `parking-alarm` "나만의 후방감지기". 수업의 제목, 꼬리표, 확인 항목은 원본 단계와 같고, 스케치는 기본값에서 원본 스케치와 같다.

#### Scenario: 원본과 같은 스케치
- **WHEN** `/lessons/parking-alarm`의 스케치를 기본값으로 "복사"한다
- **THEN** 복사한 글이 원본 `parking_alarm.ino`와 같다

### Requirement: 초음파 센서 회로
초음파 센서(HC-SR04)는 VCC를 5V에, Trig를 D2에, Echo를 D3에, GND를 GND에 이어야 한다(MUST). 모듈 보기에서는 받침에 세운 센서를 점퍼선으로 보드에 바로 잇고, 브레드보드 보기에서는 센서를 브레드보드에 꽂고 같은 칸에 점퍼선을 꽂는다. 센서 앞에는 실제 길이의 1/5로 그린 자와 책이 있다.

#### Scenario: 모듈 보기
- **WHEN** `/lessons/sonar`를 모듈 보기로 연다
- **THEN** 카드 표시를 "배선"으로 고르면 5V → 초음파 센서 VCC, 2번 핀 → Trig, 3번 핀 → Echo, GND → 초음파 센서 GND의 배선 카드 네 장이 있다
- **AND** 부품 카드에 "초음파 센서"가 있고, 누르면 뜨는 조작 카드에 거리, 책, 공기 온도가 있다

#### Scenario: 브레드보드 보기
- **WHEN** 브레드보드 보기로 바꾼다
- **THEN** 센서의 네 다리가 브레드보드의 한 줄에 꽂혀 있고, 점퍼선이 각 다리와 같은 칸에 꽂혀 있다

### Requirement: 거리 재기
`sonar`는 `pulseIn`으로 잰 왕복 시간에 0.034를 곱하고 2로 나눈 거리를 `distance:`와 소수 첫째 자리까지 보내야 한다(MUST). 응답이 없으면 `NO_ECHO`를 보낸다. 측정값은 공기 온도에 따른 소리의 속력을 따르고 읽을 때마다 조금 흔들린다. 거리는 3D의 책을 끌거나 조작 카드에서 2~50cm로 바꾼다.

#### Scenario: 30cm
- **WHEN** 거리를 30cm, 공기 온도를 20°C로 두고 실행한다
- **THEN** 시리얼 모니터에 0.2초마다 `distance:29.6`~`distance:29.8` 사이의 값이 나온다

#### Scenario: 추울 때
- **WHEN** 공기 온도를 0°C로 바꾼다
- **THEN** 같은 30cm가 30.8cm쯤으로 읽힌다

#### Scenario: 응답 없음
- **WHEN** 조작 카드에서 책을 "비스듬히" 또는 "치움"으로 바꾼다
- **THEN** 시리얼 모니터에 `NO_ECHO`가 나오고, 3D 화면의 초음파는 수신기로 돌아오지 않는다

#### Scenario: 책 끌기
- **WHEN** 3D 화면에서 책을 센서 쪽으로 끈다
- **THEN** 거리가 1cm씩 줄고, 조작 카드의 거리 값이 따라 바뀐다

#### Scenario: 측정 기록
- **WHEN** 거리를 10, 20, 30cm로 차례로 두고 실행한다
- **THEN** "측정 기록" 표의 그 줄에 읽은 횟수와 측정값의 범위가 모인다

### Requirement: 능동부저 회로
능동부저는 신호를 D6에 이어야 한다(MUST). 모듈 보기에서는 3핀 능동부저 모듈의 S를 D6에, VCC를 5V에, GND를 GND에 잇는다. 모듈의 머리핀은 GND, VCC, S 순서다. 브레드보드 보기에서는 낱개 능동부저의 + 다리를 D6에, − 다리를 GND에 잇는다.

#### Scenario: 모듈 보기
- **WHEN** `/lessons/active-buzzer`를 모듈 보기로 연다
- **THEN** 6번 핀 → 부저 S, 5V → 부저 VCC, GND → 부저 GND의 배선 카드 세 장이 있다

#### Scenario: 브레드보드 보기
- **WHEN** 브레드보드 보기로 바꾼다
- **THEN** 낱개 능동부저가 꽂혀 있고, 점퍼선이 6번 핀과 GND로 간다

### Requirement: 울리는 시간과 쉬는 시간
`active-buzzer`는 `BUZZER_ON`을 쓰고 `soundTime`만큼, `BUZZER_OFF`를 쓰고 `pauseTime`만큼 기다리기를 되풀이해야 한다(MUST). 두 시간과 `BUZZER_ON`은 스케치 값이고, `BUZZER_OFF`는 `BUZZER_ON`의 반대다. 부저는 스케치가 쓴 값이 모듈의 켜짐 신호와 같을 때 울린다. `pinMode(OUTPUT)` 전에는 울리지 않는다.

#### Scenario: 기본값
- **WHEN** 기본값으로 실행한다
- **THEN** 부저가 0.3초 울리고 0.7초 쉬기를 되풀이하고, 핀 표시의 D6가 그에 맞춰 HIGH와 LOW를 오간다

#### Scenario: 시간 바꾸기
- **WHEN** `soundTime`을 100으로 바꾼다
- **THEN** 울리는 시간이 0.1초로 줄고 쉬는 시간은 그대로다

#### Scenario: 켜짐 신호가 다른 모듈
- **WHEN** 부저의 조작 카드에서 켜짐 신호를 "LOW일 때 울림"으로 바꾼다
- **THEN** 부저가 0.7초 울리고 0.3초 쉰다
- **AND** 스케치 값 `BUZZER_ON`을 LOW로 바꾸면 다시 0.3초 울리고 0.7초 쉰다

### Requirement: 후방감지기
`parking-alarm`은 초음파 센서와 능동부저를 함께 이어, 측정한 거리가 기준 거리(`alarmDistance`)보다 가까우면 부저를 켜고 아니면 꺼야 한다(MUST). 응답이 없으면 부저를 끄고 `NO_ECHO`를 보낸다. 기준 거리와 조건식의 부등호(`<`, `<=`)는 스케치 값이다.

#### Scenario: 가까울 때
- **WHEN** 거리를 20cm로 두고 기본값으로 실행한다
- **THEN** 부저가 계속 울리고 시리얼 모니터에 `distance:19.8`쯤이 나온다

#### Scenario: 멀 때
- **WHEN** 거리를 40cm로 옮긴다
- **THEN** 부저가 그친다

#### Scenario: 경계
- **WHEN** 거리를 30cm로 둔다
- **THEN** 측정값이 29.7cm쯤이라 기준 거리 30보다 작아서 부저가 울린다

#### Scenario: 응답 없음
- **WHEN** 부저가 울리는 동안 책을 "치움"으로 바꾼다
- **THEN** 부저가 그치고 시리얼 모니터에 `NO_ECHO`가 나온다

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
