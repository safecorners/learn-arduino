# 아두이노 랩: 작업 현황

`10days-arduino`(1~9일차 수업과 부품 도감)를 아두이노 랩으로 옮기는 작업의 현황판입니다.
세부 작업은 변경마다 `openspec/changes/<변경>/tasks.md`에 있고, 여기에는 변경과 수업 단위의 진행 상황만 적습니다.

## 2026-12-11: 시작하기와 1일차만 남기고 다시 쌓기

수업 35개(시작하기 1, 1~9일차 32, 더 해 보기 2)를 모두 옮긴 뒤 돌아보고 방향을 바꿨습니다.

- **첫 수업이 기준입니다.** "1. 보드 알아보기"가 만족스럽지 않으면 그 위에 쌓은 수업도 어긋납니다. 그래서 시작하기와 1일차만 남기고, 바탕을 먼저 다진 뒤, 일차를 하나씩 다시 넣습니다.
- **코드가 한눈에 들어와야 합니다.** 수업 패널의 코드 위에 "스케치 값" 묶음이 있으면 코드가 밀립니다. 값은 부품의 조작 카드에서 바꿉니다.
- 남긴 수업은 넷입니다: `board`, `circuit`, `meet`, `blink`. 2~9일차와 "더 해 보기"의 수업, 그리고 그 수업만 쓰던 기능(시리얼 출력, PWM, 부품 끌기와 누르기, 측정 기록, 소리, 전원 레일, 상태 전이도 판 …)은 코드에서 지웠습니다.
- 수업 35개가 모두 있던 판은 태그 **`all-lessons-2026-12-11`**(커밋 2f32160, 지우기 바로 앞)에 있습니다. 일차를 되살릴 때 그 일차의 수업, 기능, 테스트, 스펙을 여기서 꺼냅니다. 예전 현황판(일차마다 확정한 것, 검토에서 남은 의견)도 그 태그의 `docs/TASKS.md`에 있습니다.

## 진행 방식

- 변경 하나는 OpenSpec 변경 하나, 브랜치 하나입니다. 브랜치는 앞 변경 위에 쌓습니다.
- 변경마다: 구현 → `npm run check`와 `openspec validate --all` → 브라우저로 화면 확인 → 화면만 보는 검토와 코드를 보는 검토가 사소한 것만 남았다고 할 때까지 고침 → `tasks.md` 체크 → 커밋.
- 커밋까지만 합니다. 푸시, PR, 머지는 요청이 있을 때 합니다. 1번 변경을 2026-12-12에 main에 머지해서 공개 주소의 수업도 넷입니다.
- 바탕(아래 1~5)이 끝나면 멈추고 "보드 알아보기"와 1일차를 확인받습니다. 그 뒤로는 일차 하나를 넣을 때마다 멈춥니다.
- 스케치는 원본 그대로 옮기고, 기본값을 채운 코드가 원본 `.ino`와 같은지 테스트로 확인합니다.

## 변경 순서

| # | 변경 | 브랜치 | 상태 |
|---|---|---|---|
| 1 | `reset-to-day-01` 시작하기와 1일차만 남기기 | `chore/reset-to-day-01` | 완료 ([#22](https://github.com/safecorners/learn-arduino/pull/22)) |
| 2 | `move-sketch-values-to-parts` 값은 부품 카드에서만 | `feat/values-on-parts` | 대기 |
| 3 | `split-lesson-panel` 위아래로 나눈 수업 패널 | `feat/split-panel` | 대기 |
| 4 | `add-board-tour-sketch` "보드 알아보기"에 실행 (R5) | `feat/board-tour-sketch` | 대기 |
| 5 | `add-part-tooltips` 부품 이름표와 작은 부품의 설명 카드 (R7) | `feat/part-tooltips` | 대기 |
| — | **멈춤: 보드 알아보기와 1일차 확인** | | |
| 6~ | 2일차부터 하루에 변경 하나 | | 대기 |

상태: 대기 → 진행 중 → 커밋 (PR 전) → 검토 중(PR 열림) → 완료(머지됨)

4 · 5번의 제안서는 수업을 지우기 전의 바탕으로 쓰여 있습니다. 그 변경을 시작할 때 지금 바탕에 맞게 먼저 고칩니다.

- `add-board-tour-sketch`: 진도 "0/29"와 필수 · 선택 수업, `knob` · `millis-interval-blink`를 예로 든 시나리오, "시리얼로 보낼 때만 TX가 깜빡임"(TX 깜빡임은 4일차에 돌아옴), 머리글 "시작하기 · 1/1".
- `add-part-tooltips`: "끌 수 있는 부품과 버튼의 3D 이름표는 그대로"라는 전제(끌기와 누르기는 지금 없음), `light-sensor-read` · `door-extend`를 예로 든 시나리오와 확인 대상.

## 지금 있는 것

### 수업

원본: [`docs/10days-arduino/day-NN.mdx`](10days-arduino/README.md) (원본 저장소의 `web/content`를 그대로 복사한 것). 괄호 안은 원본 스케치입니다.

**시작하기**
- [x] `board` 보드 알아보기 (스케치 없음. 원본에 없는 단계)

**1일차 · 회로와 첫 업로드**
- [x] `circuit` 전기가 흐르는 길 만들기 (스케치 없음)
- [x] `meet` 내 첫 코드 업로드하기 (first_upload)
- [x] `blink` 깜빡이는 속도 바꾸기 (blink_timing)

### 기능

- 일차 묶음과 내비게이션, 수업 주소(`/lessons/<id>`), 위쪽 바의 지금 수업과 이전 · 다음
- 확인 체크와 스케치 없는 수업, 진도(수업 넷 가운데 끝낸 수)
- 회로 계층: 선언 하나로 3D 부품, 전선, 배선 카드, 부품 카드. 모듈 보기와 브레드보드 보기
- 장치 둘: LED(`led`), 신호등(`trafficLight`, 불빛 하나)
- 스케치: 값 채우기, 복사, 문법 강조, 긴 줄 줄바꿈, 실행 줄, 핀 표시(HIGH · LOW), 실행 기록과 그 높이 손잡이(R3)
- 3D 화면: 부품 카드, 배선 카드, 조작 카드, 카드 표시 고르기, 이름표의 강조와 맥박 고리, 여기로 확대, 화면 초기화
- 값: 부품을 조작하는 값(`on`)은 조작 카드, 나머지는 "스케치 값". 짝인 값(`pair`)은 두 곳에 (2번 변경에서 카드로만 옮김)
- 종이 톤, 접는 수업 목록과 수업 패널, 키보드 단축키(R1)
- 테스트(vitest): 목록, 템플릿, 원본 일치, 실행 줄, 배선, 값의 자리, 색 대비

## 다시 넣을 것

일차마다 그 일차가 쓰는 기능을 함께 되살립니다. 되살리는 방법은 2일차를 시작할 때 정합니다(기본안: 태그에서 꺼내 새 바탕에 맞춤).

| 일차 | 수업 | 함께 돌아오는 기능 |
|---|---|---|
| 2 | `traffic-red-blink`, `traffic-sequence`, `traffic-pattern` | 불빛 둘 · 셋과 공통 GND 레일, 선택지의 코드 조각, 조건부 값 |
| 3 | `pwm-brightness`, `pwm-fade-up`, `pwm-breathe` | 밝기 조절(`analogWrite`), PWM 핀 표시 |
| 4 | `light-sensor-read`, `light-measure` | 조도센서, 시리얼 출력과 통신 속도, 측정 기록, 부품 끌기 |
| 5 | `smart-light-measure`, `smart-light-condition`, `smart-streetlight` | 입력 장치와 출력 장치를 한 회로에 |
| 6 | `button-module-read`, `button-toggle-edge`, `millis-elapsed-time`, `button-toggle-debounce`, `millis-interval-blink`(선택) | 버튼과 누르고 있기, 접점 튐, 기다리지 않는 `loop()`의 실행 줄, `millis()`, 선택 활동 |
| 7 | `sonar`, `active-buzzer`, `parking-alarm`, `servo`, `light-servo-map`, `servo-gate` | 초음파 센서, 부저와 소리, 서보와 건전지 팩, 전원 레일로 5V 나누기, 맞물린 값 |
| 8 | `millis-concept`, `millis-traffic-red`, `millis-traffic-independent` | 시간 띠 |
| 9 | `door-states`, `door-button-debounce`, `door-basic`, `door-extend` | 상태 전이도 판 |
| 더 해 보기 | `knob`, `parking-light` | 가변저항 |
| 부품 도감 | | 처음부터 (아직 만들지 않음) |

**되살릴 때 지킬 것**

- 수업 id와 주소는 예전 그대로 씁니다(`servo`, `knob` …). 저장된 값과 진도가 이어집니다.
- 보이는 값은 모두 어느 부품의 조작 카드에 있어야 합니다(2번 변경의 규칙). 예전에 짝인 부품이 없던 값 일곱 개의 자리:
  신호등 카드 — `traffic-sequence`의 `greenOff`, `traffic-pattern`의 `order` · `rest` / 서보 카드 — `light-servo-map`의 `mapTo` / LED 카드 — `knob`의 `mode` / UNO 보드 카드 — `millis-elapsed-time`의 `interval` · `printMs`.
  `door-states`의 세 값은 상태 전이도 판에 있었습니다.
- 지금은 수업마다 확인 항목을 꼭 적어야 합니다(`Lesson.checks`). 확인 항목이 없던 수업은 `knob` 하나였으니, 되살릴 때 항목을 적거나 "확인" 탭이 없는 수업을 다시 받게 합니다.
- 내린 제안: `add-sonar-obstacle`(R4, 7일차 뒤), `add-signal-display`(R6), `add-schematic-view`(R8). 해당 일차가 돌아온 뒤 새로 제안합니다. 예전 제안서는 태그의 `openspec/changes/`에 있습니다.

## 참고 앱과 견준 뒤 정한 것 (R1~R8)

비교와 결정은 [`docs/reference-app-comparison.md`](reference-app-comparison.md)에 있습니다. 2026-12-11 회고로 바뀐 것을 함께 적습니다.

| # | 담는 것 | 상태 |
|---|---|---|
| R1 | 키보드 단축키: `[` `]` 수업 옮기기, W A S D · 방향키 · Q E · `+` `−` 시점, R · Home 초기화, Space 실행 | 완료 (#19) |
| R2 | 부품과 짝인 스케치 값을 부품의 조작 카드에도 보이기 | 완료 (#20). 2번 변경에서 "카드에서만"으로 바뀜 |
| R3 | 실행 기록(시리얼 모니터)의 높이 손잡이 | 완료 (#21) |
| R4 | 초음파 센서의 장애물 | 내림 (7일차 뒤) |
| R5 | "보드 알아보기"에 L LED를 켜는 스케치, 실행과 확인을 모두 해야 끝냄 | 4번 변경 |
| R6 | 전류 흐름, 선마다 신호 꼬리표, 3D 위의 측정값 | 내림 |
| R7 | 부품에 올렸을 때의 이름표, 작은 부품과 점퍼선의 설명 카드 | 5번 변경 |
| R8 | 회로 선언에서 자동으로 그리는 회로도 | 내림 |

**R1 키보드 단축키**에서 정한 것

- `W`와 `↑`는 보는 자리를 위로 옮깁니다(장면이 화면 아래로 내려옴). `Q`는 3D 화면을 왼쪽으로 끌 때와 같은 방향으로 돌립니다.
- 방향키, `Space`, `Home`은 브라우저가 조절기와 스크롤에 쓰는 키라서 조절기, 스크롤되는 영역(마지막으로 누른 곳이 수업 패널이나 실행 기록일 때 포함), 좁은 배치, `Shift` 조합에서 양보합니다. 3D 화면을 누르면 다시 실행에 듣습니다.
- 글자 키는 자판의 자리로 알아봅니다(한글 입력 상태에서도 들음). `[`와 `]`는 `Alt`와 함께 찍혀도 받습니다.
- 검토에서 남은 의견(넣지 않음): 키 안내가 마우스를 올려야 보이는 설명뿐임. 글자 하나짜리 단축키를 끄거나 바꿀 수 없음(WCAG 2.1.4).

**R2 · R3**에서 정한 것

- 조작 카드의 "기본값"은 그 카드에 보이는 값을 모두 되돌립니다. 카드 안에서는 부품만 조작하는 값이 먼저, 짝인 스케치 값이 뒤입니다.
- 실행 기록의 높이는 80~480px, 기본 150px, 키보드는 16px씩입니다. 높이는 `arduino-lab:layout`에 접은 상태와 함께 저장되고 모든 수업이 함께 씁니다. 스케치 펼치기와 수업 정보 펼치기(단추 둘)는 넣지 않습니다.
- R2 검토에서 남긴 것(2번 변경에서 고침): 눕힌 휴대폰(844×390, 667×375)에서 조작 카드의 몸통 높이가 0, 폭 600~1024px에서 조작 카드의 아랫줄이 도구 막대 밑에 깔림.

## 확정한 것 (남은 수업과 화면)

| 어디 | 확정할 것 | 정한 것 |
|---|---|---|
| 시작하기 | 첫 화면 `/` | "보드 알아보기"(`board`)로 열림. 진도에 넣음 |
| 1일차 | `blink`의 외부 LED(D13)와 색 선택 | 브레드보드 보기에 남김 |
| 1일차 | `circuit`을 처음 열었을 때 | USB 전원이 꺼진 상태, 브레드보드 보기 |
| 1일차 | 스케치 없는 수업의 완료 표시 | 확인 체크를 모두 하면 완료 |
| 1일차 | `circuit`의 "풀어 볼 연결" | 보드의 조작 카드(USB 전원 아래) |
| 화면 | 종이 톤의 색 값 | 바탕 `#f4eee2`, 카드 `#fbf8f2`, 글자 `#2a2520`, 강조 `#086b69` |
| 화면 | 3D 배경의 모눈 | 화면에 붙은 모눈(24px, 다섯 칸마다 굵은 선). 시점을 돌려도 그대로 |
| 화면 | 접힌 수업 목록 | 52px 레일(지금 묶음의 이름과 수업 번호). 좁은 화면에서는 목록 띠가 사라짐 |
| 화면 | 접는 단추의 자리 | 목록은 위쪽 바 왼쪽(☰), 패널은 3D 화면의 오른쪽 가장자리 가운데(좁은 화면은 아래 가장자리) |
| 화면 | 코드 창 | 어두운 바탕을 유지하되 따뜻한 먹색. 창보다 긴 줄은 줄바꿈 |
| 화면 | 카드의 자리 | 부품의 점 가까이에서 보드와 부품을 덮지 않는 빈 자리 |
| 화면 | 조작 카드가 떴을 때의 장면 | 카드가 없는 쪽으로 비켜 서고, 긴 부품은 양 끝이 보일 만큼만 물러남 |
| 화면 | 처음 시점의 크기 | 장면이 가려지지 않은 자리에 다 들어오게 자동으로 맞춤 |
| 화면 | 휴대폰 폭에서 조작 카드를 열 때 | 고른 부품으로 다가가고, 닫으면 보던 시점으로 돌아감 |
| 화면 | 실행 기록 | 업로드 안내와 핀이 바뀐 기록(`LED_BUILTIN(13) → HIGH`). 시리얼 출력은 4일차에서 돌아옴 |

검토에서 남긴 사소한 문제(다음에 손볼 수 있는 것): 지운 수업의 주소가 돌아갈 길 없는 기본 404 화면(영어)에 닿음, 키보드로 "다음"을 눌러 마지막 수업(`blink`)에 닿으면 초점이 사라짐, 부품 카드가 점퍼선의 일부를 가림, 조작 카드의 점선이 보드를 가로지름, "UNO 보드" 점이 전원 잭 위에 있음, 도구 막대의 "카드" 이름표와 안내 글, 좁은 화면에서 출처 표기의 자리, 작은 글자, `meet`의 리셋 단추 이름표가 자리를 잡지 못함.

스크린샷: [`docs/screenshots/board-tour/`](screenshots/board-tour/), [`docs/screenshots/day-01/`](screenshots/day-01/), [`docs/screenshots/ui/`](screenshots/ui/), [`docs/screenshots/serial-height/`](screenshots/serial-height/). 수업 패널의 배치가 바뀌는 2 · 3번 변경 뒤에 다시 찍습니다.

## 지난 기록

머지한 변경입니다. 2026-12-11까지의 코드와 제안서는 태그 `all-lessons-2026-12-11`과 `openspec/changes/archive/`에 있습니다.

| 변경 | PR |
|---|---|
| `add-day-structure-and-day-01` 일차 구조와 1일차 | [#2](https://github.com/safecorners/learn-arduino/pull/2) |
| `add-day-02-traffic-light` ~ `add-day-05-smart-streetlight` 2~5일차 | [#3](https://github.com/safecorners/learn-arduino/pull/3) ~ [#6](https://github.com/safecorners/learn-arduino/pull/6) |
| `redesign-paper-layout` 종이 톤과 접는 목록 · 패널 (U1) | [#7](https://github.com/safecorners/learn-arduino/pull/7) |
| `add-scene-cards` 3D 장면 안의 카드 (U2) | [#8](https://github.com/safecorners/learn-arduino/pull/8) |
| `add-day-06-button-debounce` 6일차 | [#9](https://github.com/safecorners/learn-arduino/pull/9) |
| `add-day-07-sonar-buzzer`, `add-day-07-servo` 7일차 | [#10](https://github.com/safecorners/learn-arduino/pull/10), [#11](https://github.com/safecorners/learn-arduino/pull/11) |
| `add-day-08-millis-traffic`, `add-day-09-door-state-machine` 8 · 9일차 | [#12](https://github.com/safecorners/learn-arduino/pull/12), [#13](https://github.com/safecorners/learn-arduino/pull/13) |
| `add-board-tour` 보드 알아보기 (S) | [#16](https://github.com/safecorners/learn-arduino/pull/16) |
| `add-callout-hover-motion` 이름표의 강조와 맥박 고리 (S2) | [#17](https://github.com/safecorners/learn-arduino/pull/17) |
| `add-parking-light` 주차 신호등 (X1) | [#18](https://github.com/safecorners/learn-arduino/pull/18) |
| `add-keyboard-shortcuts` 키보드 단축키 (R1) | [#19](https://github.com/safecorners/learn-arduino/pull/19) |
| `add-part-card-sketch-values` 부품 카드의 스케치 값 (R2) | [#20](https://github.com/safecorners/learn-arduino/pull/20) |
| `add-panel-expand` 실행 기록의 높이 손잡이 (R3) | [#21](https://github.com/safecorners/learn-arduino/pull/21) |
| `reset-to-day-01` 시작하기와 1일차만 남기기 | [#22](https://github.com/safecorners/learn-arduino/pull/22) |
