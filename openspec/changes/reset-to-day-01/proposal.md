# 시작하기와 1일차만 남기기

## Why

수업 35개(시작하기 1, 1~9일차 32, 더 해 보기 2)를 모두 옮긴 뒤 2026-12-11에 돌아봤습니다.

- 첫 수업이 기준입니다. "1. 보드 알아보기"가 만족스럽지 않으면 그 위에 쌓은 수업도 어긋납니다.
- 수업 패널의 코드 위에 "스케치 값" 묶음이 있어 코드가 한눈에 들어오지 않습니다.

바탕(값의 자리, 패널 배치, 보드 수업)을 고치려면 그 바탕을 쓰는 수업 35개와 장치 11개를 함께 고쳐야 합니다. 그래서 시작하기와 1일차만 남기고 나머지를 지운 뒤, 바탕을 다지고, 일차를 하나씩 다시 넣기로 했습니다. 이 변경은 지우는 일만 합니다. 남은 수업 넷의 화면은 수업 목록과 진도 말고는 그대로입니다.

## What Changes

- **BREAKING** 수업을 넷만 남깁니다: `board`(시작하기), `circuit`, `meet`, `blink`(1일차). 2~9일차의 수업 29개와 "더 해 보기"의 수업 2개, 그 주소(`/lessons/servo` 등)가 없어집니다. 화면의 진도는 "0/29"에서 "0/4"가 됩니다.
- **BREAKING** 남은 수업이 쓰지 않는 기능을 코드에서 지웁니다: 시리얼 출력과 통신 속도, 밝기 조절(PWM)과 아날로그 · 서보 핀 표시, 부품 끌기와 누르기, 측정 기록, 소리, 전원 레일과 건전지 팩, 상태 전이도 판, 시간 띠, 선택 활동, 맞물린 값과 조건부 값, 불빛 둘 · 셋의 공통 GND 배선, `millis()`와 기다리지 않는 `loop()`의 실행 줄, 확인 항목이 없는 수업(탭 없이 설명만 보이는 수업 정보).
- 장치는 LED(`led`)와 신호등(`trafficLight`, 불빛 하나)만 남습니다.
- 스케치 아래의 창은 늘 "실행 기록"입니다(업로드 안내와 핀이 바뀐 기록). 높이 손잡이는 그대로입니다.
- 지운 수업의 스펙(`lessons-day-02` ~ `09`, `lessons-extra`)을 없애고, 공용 스펙에서 지운 기능의 요구사항을 뺍니다. 지운 수업을 예로 든 시나리오는 남은 수업으로 바꿉니다.
- 대기 중이던 변경 `add-sonar-obstacle`(R4), `add-signal-display`(R6), `add-schematic-view`(R8)를 내립니다.
- 지운 수업의 스크린샷을 지우고 `README.md`, `docs/TASKS.md`를 지금 상태로 다시 씁니다.

지운 것은 모두 태그 `all-lessons-2026-12-11`(커밋 2f32160, 이 변경의 바로 앞)에 있습니다. 일차를 되살릴 때 그 일차의 수업, 기능, 테스트, 스펙을 거기서 꺼냅니다.

## 확정할 것

2026-12-11에 물어서 정한 것입니다.

| 항목 | 정한 것 | 다른 안 |
|---|---|---|
| 남기는 수업 | 시작하기(`board`)와 1일차(`circuit`, `meet`, `blink`) | |
| 지우는 깊이 | 남은 수업이 쓰지 않는 기능까지 | 수업 파일만 지우고 공용 기능은 둠 |
| 스펙과 문서 | 코드와 함께 지움 | 스펙은 두고 "쉬는 중"으로 표시 |

이 변경 안에서 기본안으로 정한 것입니다. 일차를 되살릴 때 다시 볼 수 있습니다.

| 항목 | 기본안 | 다른 안 |
|---|---|---|
| "값만 다른 것"의 경계 | 남은 수업의 화면에 보이지 않는 동작을 만드는 코드는 지우고, 값만 다른 것(핀 이름, 색 목록, C 키워드 목록)과 3D 모델의 생김새(신호등 모듈의 세 불빛, 브레드보드의 전원 레일 줄무늬, 보드의 TX · RX LED)는 둠 | 모델도 쓰는 부분만 남김 |
| 신호등 장치 | 불빛 하나만 잇는다. 둘 이상을 적으면 오류 | 세 불빛의 배선을 남겨 둠 |
| 기다리지 않는 `loop()` | 화면이 멈추지 않게 하는 지킴이만 남김(한 바퀴를 1ms로 침). 6일차의 실행 줄 규칙(평소 줄과 드문 줄)은 지움 | 통째로 남김 |
| 스케치 아래 창의 이름 | 늘 "실행 기록". 시리얼 출력이 돌아오는 4일차에 "시리얼 모니터"가 돌아옴 | |
| 저장된 값 | `arduino-lab:*`에 남은 지운 수업의 값과 끝낸 표시는 지우지 않고 읽지도 않음. 수업이 돌아오면 다시 쓰임 | 처음 열 때 지움 |
| 내리는 제안 셋 | 폴더를 지움(태그에 있음) | 남겨 두고 "보류" 표시 |

## 넣지 않는 것

- 값의 자리 바꾸기(`move-sketch-values-to-parts`), 패널 나누기(`split-lesson-panel`). 다음 변경입니다. 이 변경이 끝났을 때 수업 패널의 "스케치 값" 묶음은 그대로 있습니다.
- 남은 수업의 글, 스케치, 회로 바꾸기.
- 스크린샷 다시 찍기. 패널 배치가 바뀌는 다음 두 변경 뒤에 찍습니다.
- main에 머지하기. 머지하면 공개 주소의 수업도 넷으로 줄어들므로 요청이 있을 때 합니다.

## Capabilities

### New Capabilities

없음.

### Modified Capabilities

- `lesson-catalog`: 수업 넷과 묶음 둘. 선택 활동과 "더 해 보기"를 뺍니다.
- `lesson-checklist`: 확인 항목이 없는 수업의 시나리오를 뺍니다(남은 수업 넷에는 모두 확인 항목이 있음).
- `circuit-views`: 장치 둘(LED, 신호등의 불빛 하나)만 남깁니다. 전원 레일, 공통 GND 레일, 건전지 팩, 입력 장치의 배선을 뺍니다.
- `sketch-simulation`: 디지털 출력과 `delay()`만 남깁니다. 시리얼, PWM, 아날로그 입력, `millis()`, 소리, 서보, 측정 기록, 맞물린 값과 조건부 값을 뺍니다.
- `stage-interaction`: 고르기와 카드만 남깁니다. 부품 끌기와 누르기, 상태 전이도 판, 넓은 부품의 따로 보이기를 뺍니다.
- `workbench-layout`: 측정 기록, 소리 단추, 통신 속도, "선택" 꼬리표, 전이도 판에 따른 배치를 뺍니다.
- `keyboard-shortcuts`: 지운 조절기(누르고 있기, 전이도 판의 고르기 칸)를 예로 든 시나리오를 고칩니다.
- `lessons-day-02` ~ `lessons-day-09`, `lessons-extra`: 없앱니다(`retire_capabilities`).

## Impact

- 지우는 파일: `src/lessons/day2` ~ `day9`와 `extra`(테스트까지 59개), 장치 9개(`battery-pack`, `button`, `buzzer`, `light-sensor`, `power-rail`, `servo`, `sonar`, `state-diagram`, `time-strip`), 3D 모델 6개(`battery`, `buzzer`, `discrete`, `servo`, `sonar`, `time-strip`), `src/sim`의 `bounce` · `print` · `random`, `src/lib`의 `measure` · `pin-state` · `sound`, 컴포넌트 `MeasureLog` · `SoundToggle` · `StateDiagramPanel`, 원본 스케치 사본 24개, 그 테스트.
- 줄이는 파일: `src/circuit`(`types`, `plan`, `views`, `runtime`, `netlist`, `pins`, `assemble`, `testing`, `devices/lamp`, `devices/traffic`), `src/sim`(`program`, `runner`, `clock`), `src/lib`(`controls`, `sketch`, `persist`, `progress`, `callouts`. `layout` · `store` · `shortcuts`는 주석만), `src/scene`(`pointer`, `stage`, `parts`, `modules`, `callout`, `materials`), 컴포넌트 13개, `src/app/globals.css`(752 → 670줄), `src/lessons/types.ts` · `index.ts` · `day1/meet.ts`.
- 테스트는 남은 수업과 남은 기능의 경우만 남깁니다(317개).
- 주소: 지운 수업의 주소는 404입니다. `/`는 전처럼 `/lessons/board`로 갑니다.
- 저장 키와 의존성은 바뀌지 않습니다. `arduino-lab:sound`는 더 읽지 않습니다.
- `openspec/config.yaml`의 프로젝트 설명에 지금 상태와 태그를 적습니다.
