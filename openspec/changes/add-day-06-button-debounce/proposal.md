# Proposal

## Why

5일차까지의 입력은 조도센서처럼 천천히 변하는 값이었습니다. 6일차 "버튼과 디바운싱"은 사람이 누르는 순간을 다룹니다: 버튼의 값을 읽고(`digitalRead`), 누르기 시작한 순간을 찾아 상태를 바꾸고(상태 변수), 접점이 튀어도 한 번만 세도록 시간을 잽니다(`millis()`, 디바운싱). 이 일차부터 `loop()`가 `delay()` 없이 돕니다.

## What Changes

- **6일차 수업 5개**를 원본(`docs/10days-arduino/day-06.mdx`)의 단계대로 옮깁니다.
  - `button-module-read` 버튼의 신호 읽기: `button_module_read.ino`. 버튼을 누르고 있으면 `button:1`, 떼면 `button:0`.
  - `button-toggle-edge` 누르는 순간 찾기: `button_toggle_edge.ino`. 누르는 순간에 빨간불(D11)의 상태를 뒤집습니다. 디바운싱 전이라 접점이 튀면 한 번 눌러도 `PRESS_COUNT`가 여러 번 올라갑니다.
  - `millis-elapsed-time` 경과 시간 측정하기: `millis_elapsed_time.ino`. 보드만 쓰고, 시리얼 모니터는 9600 baud입니다.
  - `button-toggle-debounce` 흔들림 없이 한 번만: `button_toggle_debounce.ino`. 같은 값이 30ms 유지되어야 인정합니다.
  - `millis-interval-blink` 기다리지 않고 깜빡이기 (선택 활동): `millis_interval_blink.ino`.
- 수업 목록에 **6일차 묶음**이 생깁니다. 진도의 전체 수가 14에서 18이 됩니다(선택 활동은 넣지 않음).
- **버튼 장치**: 모듈 보기는 버튼 모듈(S, VCC, GND; 누르면 HIGH), 브레드보드 보기는 택트 스위치와 10kΩ 풀다운 저항. 두 보기에서 스케치가 같습니다.
- **3D 직접 조작: 누르기**. 3D 화면의 버튼을 누르고 있는 동안 눌립니다. 실험 값의 "버튼" 단추로도(마우스, 터치, 키보드의 스페이스·엔터) 똑같이 누를 수 있습니다. 누른 상태는 저장하지 않습니다.
- **접점 튐**: 버튼을 누르거나 뗄 때 값이 잠깐 흔들립니다. 흔들리는 시간을 실험 값으로 바꿀 수 있고(0이면 튀지 않음), 실행할 때마다 같은 순서로 재현됩니다.
- **기다리지 않는 `loop()`의 실행 줄**: `delay()` 없이 도는 `loop()`는 평소에는 마지막 줄을 강조하고, 평소와 다른 길로 간 바퀴(버튼을 누른 순간 등)는 평소에 지나지 않던 줄을 차례로 잠깐씩 보여 줍니다.
- 브레드보드 회로 검사가 **쓰지 않는 다리**(택트 스위치의 나머지 두 다리)를 알게 됩니다. 택트 스위치는 대각선의 두 다리를 써서, 어느 방향으로 꽂아도 같은 회로가 됩니다.
- 1~5일차 수업의 동작은 바뀌지 않습니다.

### 확정할 것

구현은 기본안을 따릅니다. 다르게 하고 싶은 것은 검토 때 정합니다.

| 확정할 것 | 기본안 | 다른 선택 |
|---|---|---|
| 버튼 모듈의 눌림값 | 누르면 HIGH(1), 평소에는 LOW(0). 브레드보드 보기는 풀다운 저항으로 같은 값 | 누르면 LOW인 모듈(풀업) |
| 스케치의 `PRESSED` | 실험 값(HIGH 또는 LOW). 기본값 HIGH에서 스케치는 원본과 같음. LOW로 두면 떼는 순간에 바뀌는 것을 볼 수 있음 | HIGH로 고정 |
| 접점 튐 | 실험 값 "접점이 튀는 시간" 0~20ms, 기본 8ms. 누를 때 0~3번, 뗄 때 0~1번 튐(튀지 않는 때도 있음). 실행마다 같은 순서 | 튀지 않는 버튼만, 또는 무작위 |
| 버튼을 누르는 방법 | 3D의 버튼을 누르고 있기, 또는 실험 값의 "버튼" 단추(스페이스·엔터). 누른 상태는 저장하지 않음 | 한 번 누르면 눌린 채로 남는 스위치 |
| 디바운싱 시간 | 실험 값 0~100ms, 기본 30ms(원본 그대로) | 30ms 고정 |
| 기다리지 않는 `loop()`의 속도 | 한 바퀴를 1ms로 침(실제 보드는 훨씬 빠름). 접점 튐도 1ms 단위 | 더 잘게 |
| `millis-elapsed-time`의 실험 값 | 간격(`interval`)과 출력 간격(`delay`). 안내 글의 "1초"는 간격을 따라 바뀜 | 고정 |
| 브레드보드의 GND | 버튼의 풀다운 저항도 GND 레일에 꽂음. LED와 함께 쓰는 수업은 레일을 LED 쪽 점퍼선 하나로 GND에 이음(점퍼선이 모듈 보기보다 하나 적음) | 버튼에 GND 점퍼선을 따로 |

## Capabilities

### New Capabilities

- `lessons-day-06`: 6일차 "버튼과 디바운싱"의 수업 5개가 담는 내용과 동작, 버튼 회로

### Modified Capabilities

- `lesson-catalog`: 6일차 묶음이 생기고 진도의 전체 수가 18이 됩니다. 일차 묶음 안의 선택 활동을 다룹니다.
- `stage-interaction`: 부품 누르기, 실험 값의 누르는 단추
- `sketch-simulation`: 기다리지 않는 `loop()`의 실행 줄
- `circuit-views`: 브레드보드 회로 검사가 쓰지 않는 다리를 다룹니다.

## Impact

- 새 파일: `src/circuit/devices/button.ts`, `src/lessons/day6/*`, 비교용 스케치 5개, 3D 부품(버튼 모듈, 택트 스위치)
- 고치는 파일: `src/sim/program.ts`·`clock.ts`(실행 줄, 화면 시각), `src/circuit/types.ts`·`runtime.ts`(장치가 가상 시각을 읽음), `src/circuit/netlist.ts`·`plan.ts`, `src/scene/pointer.ts`·`modules.ts`·`discrete.ts`, `src/lessons/types.ts`(누르는 단추 실험 값), `src/components/ParamPanel.tsx`·`Workbench.tsx`, `src/app/globals.css`
- 새 의존성은 없습니다.
