# 10days-arduino 수업 이관: 작업 현황

`10days-arduino`(1~9일차 수업과 부품 도감)를 아두이노 랩으로 옮기는 작업의 현황판입니다.
세부 작업은 변경마다 `openspec/changes/<변경>/tasks.md`에 있고, 여기에는 변경과 수업 단위의 진행 상황만 적습니다.

- 수업이 검증까지 끝나면 이 문서에 체크합니다.
- 변경 하나는 브랜치 하나, PR 하나입니다. 일차가 끝날 때마다 멈추고 검토를 받습니다. (2026-12-08에는 요청에 따라 3일차부터 멈추지 않고 이어서 진행했습니다. 그동안의 "확정할 것"은 기본안으로 구현하고 아래 표에 "기본안 (검토 전)"으로 적었습니다.)
- 스케치는 원본 그대로 옮기고, 기본값을 채운 코드가 원본 `.ino`와 같은지 테스트로 확인합니다.

## 변경 순서

| # | 변경 | 브랜치 | PR | 상태 |
|---|---|---|---|---|
| 1 | `add-day-structure-and-day-01` | `feat/day-01-foundation` | [#2](https://github.com/safecorners/learn-arduino/pull/2) | 완료 |
| 2 | `add-day-02-traffic-light` | `feat/day-02-traffic-light` | [#3](https://github.com/safecorners/learn-arduino/pull/3) | 완료 |
| 3 | `add-day-03-pwm` | `feat/day-03-pwm` | [#4](https://github.com/safecorners/learn-arduino/pull/4) | 완료 |
| 4 | `add-day-04-light-sensor` | `feat/day-04-light-sensor` | [#5](https://github.com/safecorners/learn-arduino/pull/5) | 완료 |
| 5 | `add-day-05-smart-streetlight` | `feat/day-05-smart-streetlight` | [#6](https://github.com/safecorners/learn-arduino/pull/6) | 완료 |
| 6 | `add-day-06-button-debounce` | `feat/day-06-button-debounce` | | 보류 (기반과 버튼 장치까지 구현, U2 뒤에 이어감) |
| U1 | `redesign-paper-layout` | `feat/ui-paper-layout` | [#7](https://github.com/safecorners/learn-arduino/pull/7) | 완료 |
| U2 | `add-scene-cards` | `feat/ui-scene-cards` | | 진행 중 |
| 7a | `add-day-07-sonar-buzzer` | `feat/day-07-sonar-buzzer` | | 대기 |
| 7b | `add-day-07-servo` | `feat/day-07-servo` | | 대기 |
| 8 | `add-day-08-millis-traffic` | `feat/day-08-millis-traffic` | | 대기 |
| 9 | `add-day-09-door-state-machine` | `feat/day-09-door` | | 대기 |
| 10 | `add-parts-catalog` | `feat/parts-catalog` | | 대기 |

상태: 대기 → 진행 중 → 검토 중(PR 열림) → 완료(머지됨)

U1, U2는 수업 이관 사이에 끼워 넣은 화면 구성 리팩토링입니다(2026-12-09 결정). U1은 종이 톤과 접는 목록 · 패널, U2는 3D 장면 안의 설명 카드와 부품 조작 카드입니다. 6일차는 새 화면 위에서 마무리합니다.

## 기반

변경 1에 들어갑니다. 뒤 일차에서 필요한 기반은 그 일차 변경에 들어갑니다.

- [x] OpenSpec 도입, 작업 문서
- [x] 일차 묶음과 내비게이션
- [x] 확인 체크와 스케치 없는 수업
- [x] 회로 계층(선언 하나로 3D 부품, 전선, 배선 표)
- [x] 모듈 보기 / 브레드보드 보기 전환
- [x] 스케치를 옮겨 쓰는 실행 도우미(`createProgram`)
- [x] 테스트(vitest): 목록, 템플릿, 원본 일치, 실행 줄, 배선
- [x] 원본 수업 문서를 저장소로 가져오기 (`docs/10days-arduino/`: 1~9일차, 부품 도감, 9일차 그림)
- [x] 브레드보드의 공통 GND 레일: 신호등 불빛 1~3개 (2일차)
- [x] 밝기 조절(`Led.pwm`)과 PWM 핀 표시, 코드 창의 긴 줄 줄바꿈 (3일차)
- [x] 3D 직접 조작: 끌기 (4일차)
- [x] 조도센서 장치, 시리얼 출력(`a.serial`)과 통신 속도 표시, 측정 기록 표 (4일차)
- [x] 입력 장치와 출력 장치를 한 회로에 (조도센서 + 빨간불), 조건문을 실험 값으로 만들기 (5일차)
- [ ] 3D 직접 조작: 누르기, 접점 튐 (6일차)
- [ ] 소리와 음소거 (7일차)

## 화면

수업 이관 사이에 넣은 화면 구성 리팩토링입니다. 스크린샷은 [`docs/screenshots/ui/`](screenshots/ui/)에 있습니다.

- [x] 종이 톤: 색 토큰, 3D 화면의 모눈 배경과 잉크 선, 색 대비 테스트 (U1)
- [x] 접는 수업 목록(레일)과 수업 패널, 접은 상태 저장 (U1)
- [x] 위쪽 바의 지금 수업과 이전 · 다음 (U1)
- [ ] 3D 장면 안의 부품 카드와 배선 카드 (U2)
- [ ] 부품을 누르면 뜨는 조작 카드, 스케치 값 (U2)
- [ ] 1~5일차 스크린샷을 새 화면으로 다시 찍기 (U2)

## 수업

원본: [`docs/10days-arduino/day-NN.mdx`](10days-arduino/README.md) (원본 저장소의 `web/content`를 그대로 복사한 것). 괄호 안은 원본 스케치입니다.

### 1일차 · 회로와 첫 업로드
- [x] `circuit` 전기가 흐르는 길 만들기 (스케치 없음)
- [x] `meet` 내 첫 코드 업로드하기 (first_upload) · 기존 수업
- [x] `blink` 깜빡이는 속도 바꾸기 (blink_timing) · 기존 수업

### 2일차 · 코드로 신호등 켜기
- [x] `traffic-red-blink` 빨간불부터 제어하기 (traffic_red_blink)
- [x] `traffic-sequence` 세 가지 불빛에 순서 주기 (traffic_sequence)
- [x] `traffic-pattern` 나만의 신호 패턴 만들기 (원본 스케치 없음, 고른 순서와 시간으로 스케치를 만듦)

### 3일차 · PWM과 숨쉬는 LED
- [x] `pwm-brightness` 숫자로 밝기 조절하기 (pwm_brightness)
- [x] `pwm-fade-up` 조금씩 밝아지는 빛 만들기 (pwm_fade_up)
- [x] `pwm-breathe` 숨쉬는 LED 완성하기 (pwm_breathe)

### 4일차 · 조도센서로 빛 읽기
- [x] `light-sensor-read` 조도센서의 값 읽기 (light_sensor_read)
- [x] `light-measure` 밝을 때와 어두울 때 비교하기 (원본 단계에 스케치 없음, 앞 수업의 스케치를 그대로 쓰고 측정 기록 표를 더함)

### 5일차 · 조건문과 스마트 가로등
- [x] `smart-light-measure` 측정값과 배선 다시 확인하기 (smart_light_measure)
- [x] `smart-light-condition` 내가 쓸 조건 정하기 (원본 단계에 스케치 없음, 기준값과 부등호를 고르면 조건문이 들어간 스케치를 만듦)
- [x] `smart-streetlight` 스스로 켜지는 가로등 만들기 (smart_streetlight)

### 6일차 · 버튼과 디바운싱
- [ ] `button-module-read` 버튼의 신호 읽기 (button_module_read)
- [ ] `button-toggle-edge` 누르는 순간 찾기 (button_toggle_edge)
- [ ] `millis-elapsed-time` 경과 시간 측정하기 (millis_elapsed_time)
- [ ] `button-toggle-debounce` 흔들림 없이 한 번만 (button_toggle_debounce)
- [ ] `millis-interval-blink` 기다리지 않고 깜빡이기 (millis_interval_blink) · 선택

### 7일차 · 초음파 센서와 부저
- [ ] `sonar` 초음파 센서로 거리 재기 (sonar)
- [ ] `active-buzzer` 능동부저로 신호 보내기 (active_buzzer)
- [ ] `parking-alarm` 나만의 후방감지기 (parking_alarm)
- [ ] `servo` 서보모터로 움직임 만들기 (servo_test) · 선택 · 기존 수업
- [ ] `light-servo-map` (light_servo_map) · 선택 · 제목은 7일차에 정함
- [ ] `servo-gate` (servo_gate) · 선택 · 제목은 7일차에 정함

### 8일차 · millis()와 신호등
- [ ] `millis-concept` millis()와 경과 시간 이해하기 (스케치 없음)
- [ ] `millis-traffic-red` 빨간불을 1초마다 바꾸기 (millis_traffic_red)
- [ ] `millis-traffic-independent` 세 불빛을 각자의 간격으로 (millis_traffic_independent)

### 9일차 · 상태머신과 버튼 자동문
- [ ] `door-states` 상태 전이표와 전이도 그리기 (스케치 없음)
- [ ] `door-button-debounce` 버튼 디바운싱만 확인하기 (door_button_debounce)
- [ ] `door-basic` 3초 뒤 자동으로 닫기 (door_basic)
- [ ] `door-extend` 다시 누르면 시간 연장 (door_extend)

### 더 해 보기
- [x] `knob` 노브로 밝기 조절 · 기존 수업 (일차 구조로 옮기기만 함) · 선택
- [x] `servo` 서보모터 움직이기 · 기존 수업 · 선택 (7일차 변경에서 7일차로 옮김)

### 부품 도감
- [ ] 부품 20종 목록과 설명
- [ ] 수업에서 만든 부품의 3D 보기

## 일차에서 확정할 것

각 일차의 `proposal.md`에 기본안과 함께 적고, PR 검토 때 확정합니다.

| 일차 | 확정할 것 | 기본안 | 결정 |
|---|---|---|---|
| 1 | `blink`의 외부 LED(D13)와 색 선택 | 브레드보드 보기에 남김 | 기본안 (PR #2 머지) |
| 1 | 첫 화면 `/` | 1일차 첫 수업 `circuit`(스케치 없음)으로 열림 | 기본안 (PR #2 머지) |
| 1 | `circuit`을 처음 열었을 때 | USB 전원이 꺼진 상태, 브레드보드 보기 | 기본안 (PR #2 머지) |
| 1 | 스케치 없는 수업의 완료 표시 | 확인 체크를 모두 하면 완료 | 기본안 (PR #2 머지) |
| 1 | "더 해 보기"의 수업과 진도 | 선택 수업으로 두고 진도의 전체 수에 넣지 않음 | 기본안 (PR #2 머지) |
| 2 | 스케치 없는 `traffic-pattern` | 고른 순서, 시간, 쉬는 시간으로 스케치를 만들어 실행. 한 번 실행하면 끝낸 수업 | 기본안 (PR #3 머지) |
| 2 | `traffic-sequence`의 "초록불 끄는 줄 빼기" | 실험 값으로 넣음 (기본값은 원본 스케치 그대로) | 기본안 (PR #3 머지) |
| 2 | 브레드보드 보기에서 불빛이 하나일 때 | 세 불빛일 때와 같은 자리에 꽂고 GND 레일을 씀 | 기본안 (PR #3 머지) |
| 2 | 2일차 수업의 첫 보기 | 모듈 보기 | 기본안 (PR #3 머지) |
| 2 | 스케치에 `Serial`이 없는 수업의 시리얼 모니터 | 핀이 바뀐 기록(`redPin(11) → HIGH`)을 보여 줌. 4일차에서 다시 정함 | 기본안 (PR #3 머지) |
| 3 | `pwm-brightness`에서 실행 중에 밝기 값을 바꿀 때 | 바꾸는 즉시 반영 (실제 보드는 다시 업로드) | 기본안 (검토 전) |
| 3 | 3D LED의 밝기 | 눈이 느끼는 밝기에 맞춰 작은 값(10)도 보이게 | 기본안 (검토 전) |
| 3 | PWM 핀 표시 | 값과 비율(`PWM 100 · 39%`), 켜짐/꺼짐 무늬의 막대. `knob`도 같이 바뀜 | 기본안 (검토 전) |
| 3 | `Serial` 없는 스케치의 모니터 (반복문) | 핀에 쓴 값이 바뀔 때마다 한 줄 (`redPin(11) → 125`) | 기본안 (검토 전) |
| 3 | `for`문이 더하는 값(5) | 실험 값으로 넣지 않음 | 기본안 (검토 전) |
| 3 | 코드 창보다 긴 줄 | 창 너비에서 줄바꿈, 이어지는 줄은 들여쓰기. 모든 수업에 적용 | 기본안 (검토 전) |
| 4 | 스케치 없는 원본 단계 `light-measure` | 앞 수업과 같은 스케치를 보여 주고 실행. 읽은 값을 상황별 "측정 기록" 표에 모음. 한 번 실행하면 끝낸 수업 | 기본안 (검토 전) |
| 4 | 측정 기록의 보관 | 수업을 떠나면 지워짐. 기준값은 실험 값이라 저장됨 | 기본안 (검토 전) |
| 4 | 센서를 가리는 방법 | 3D의 가림판을 끌거나 실험 값의 슬라이더(0~100%, 5%씩) | 기본안 (검토 전) |
| 4 | 센서값의 크기 | 교실 약 690, 가렸을 때 약 190, 창가 약 890, 손전등 약 1010, ±5 흔들림. 밝을수록 커짐 | 기본안 (검토 전) |
| 4 | 조도센서 모듈의 핀 | VCC, GND, DO, AO 네 개. DO는 잇지 않음 | 기본안 (검토 전) |
| 4 | 시리얼 모니터의 통신 속도(115200, 9600) | 스케치의 `Serial.begin()` 값을 모니터 머리에 표시. 속도를 잘못 맞춘 경우는 흉내 내지 않음 | 기본안 (검토 전) |
| 4 | `Serial`이 없는 스케치의 모니터 (2일차에서 미룬 것) | 창 이름을 "실행 기록"으로 바꾸고 핀이 바뀐 기록을 계속 보여 줌. TX LED는 시리얼로 보낼 때만 깜빡임 | 기본안 (검토 전) |
| 4 | 시리얼 플로터 | 만들지 않고 도움말로만 소개 | 기본안 (검토 전) |
| 5 | 스케치 없는 원본 단계 `smart-light-condition` | 기준값과 부등호를 고르면 조건문(`if`/`else`)이 들어간 스케치를 만들어 실행. 한 번 실행하면 끝낸 수업 | 기본안 (검토 전) |
| 5 | 고를 수 있는 부등호 | `<`와 `>` 두 가지(원본 글 그대로). "같을 때는 어느 쪽?"은 도움말로 물음 | 기본안 (검토 전) |
| 5 | `smart-streetlight`의 기준값과 부등호 | 실험 값으로 바꿀 수 있음. 기본값(500, `<`)에서 스케치는 원본과 같음 | 기본안 (검토 전) |
| 5 | 어두울 때 값이 커지는 센서 | 흉내 내지 않음. 센서는 4일차와 같이 밝을수록 큰 값. `>`를 고르면 반대로 도는 가로등을 볼 수 있음 | 기본안 (검토 전) |
| 5 | 5일차의 측정 기록 | 수업마다 새로 측정. 4일차의 기록과 기준값은 가져오지 않음 | 기본안 (검토 전) |
| 5 | 읽는 간격 | 실험 값(기본 100ms, 원본 그대로) | 기본안 (검토 전) |
| U1 | 종이 톤의 색 값 | 바탕 `#f4eee2`, 카드 `#fbf8f2`, 글자 `#2a2520`, 강조 `#086b69` | 기본안 (PR #7 머지) |
| U1 | 3D 배경의 모눈 | 화면에 붙은 모눈(24px, 다섯 칸마다 굵은 선). 시점을 돌려도 그대로 | 기본안 (PR #7 머지) |
| U1 | 접힌 수업 목록 | 52px 레일(지금 묶음의 이름과 수업 번호). 좁은 화면에서는 목록 띠가 사라짐 | 기본안 (PR #7 머지) |
| U1 | 목록을 접는 단추의 자리 | 위쪽 바 왼쪽(☰) | 기본안 (PR #7 머지) |
| U1 | 패널을 접는 단추의 자리 | 3D 화면의 오른쪽 가장자리 가운데 (좁은 화면은 아래 가장자리) | 기본안 (PR #7 머지) |
| U1 | 코드 창 | 어두운 바탕을 유지하되 따뜻한 먹색 | 기본안 (PR #7 머지) |
| 7 | 5V가 둘 이상 필요한 회로의 모듈 보기 | 브레드보드 전원 레일 사용 | |
| 7 | 서보 전원 | 원본대로 외부 전원(건전지 팩)과 공통 GND | |
| 8, 9 | 스케치 없는 `millis-concept`, `door-states` | 설명과 그림 중심 | |
| 도감 | 3D로 보여 줄 부품 | 수업에서 만든 6종만 3D, 나머지는 설명과 아이콘 | |
