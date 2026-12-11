# Design

## Context

- `.panel`은 스크롤되는 세로 줄 하나입니다(`globals.css`): `LessonInfo` → `MeasureLog` → 스케치 영역(머리와 단추, "스케치 값", `.code`, `.serial`). `.code`는 내용만큼 높고 `.serial-lines`는 `height: 150px`입니다.
- 폭 1100px 이하에서는 `.app`의 높이가 `auto`이고 패널이 3D 화면 아래로 내려가 페이지 전체가 스크롤됩니다.
- 접은 상태(수업 목록, 수업 패널)는 `src/lib/layout.ts`와 `arduino-lab:layout`에 있습니다.
- 실행하면 `toggleRun()`이 코드가 보이게 패널을 내립니다(`revealSketch`). 이 변경은 그 동작을 건드리지 않습니다.
- 이 변경은 처음에 스케치 펼치기와 수업 정보 펼치기도 담았습니다. 2026-12-11에 둘을 빼기로 해서 패널의 배치는 전과 같고(한 줄로 스크롤), 시리얼 모니터의 높이만 바꿀 수 있게 됩니다.

## Goals / Non-Goals

**Goals:**
- 높이 계산은 DOM 없이 테스트합니다.
- 높이를 저장하기 전의 `arduino-lab:layout` 값도 그대로 읽힙니다.

**Non-Goals:**
- 수업 패널에 한 가지만 남기는 펼치기(스케치, 수업 정보).
- 수업 패널의 너비 조절.

## Decisions

### 1. 시리얼 모니터의 높이

- `src/lib/layout.ts`에 `SERIAL_HEIGHT = { min: 80, max: 480, base: 150, step: 16 }`과 `clampSerialHeight()`, `stepSerialHeight()`(키보드), `dragSerialHeight()`(끌기)를 두고, 저장하는 배치 값에 `serialHeight`를 더합니다. 저장된 값이 없거나 숫자가 아니면 기본 높이입니다(예전에 저장한 `arduino-lab:layout`도 그대로 읽힘).
- 배치 값에 숫자가 하나 섞였으므로, 접을 수 있는 것의 이름은 `Fold = 'nav' | 'panel'`로 따로 둡니다(`Lab`의 접기 단추가 높이를 뒤집지 않게).
- 손잡이(`#serial-grip`)는 `.serial` 맨 위의 `div`입니다: `role="separator"`, `aria-orientation="horizontal"`, `aria-label`(창의 이름을 따라 "시리얼 모니터 높이" 또는 "실행 기록 높이"), `aria-controls`, `aria-valuenow` · `aria-valuemin` · `aria-valuemax` · `aria-valuetext`, `tabIndex={0}`. 보이는 띠는 10px이지만 누를 수 있는 곳은 위아래로 7px씩 넓혔습니다(`::after`).
- 끌기는 포인터 이벤트로 합니다(`setPointerCapture`). 끄는 동안의 높이는 `SerialMonitor`의 상태(`drag`)에만 두고, 놓을 때 저장합니다(끄는 내내 localStorage에 쓰지 않음). 끌기가 끊기면(`pointercancel`) 끌기 전 높이로 돌아갑니다. 손잡이에는 `touch-action: none`을 줍니다.
- 칸은 아래로 자라므로, 높이를 손으로 바꿀 때마다 가장 가까운 스크롤 영역(수업 패널, 좁은 배치에서는 페이지)을 자란 만큼 옮깁니다. 그래야 손잡이가 끄는 손을 따라오고, 키보드로 높였을 때 늘어난 곳이 화면 밖으로 나가지 않습니다.
- 키보드: `↑` 높이기, `↓` 낮추기, `Home` 가장 낮게, `End` 가장 높게. 두 번 누르기와 `Enter`는 기본 높이.
- 높이는 `.serial-lines`의 `style`(`height`)로 들어갑니다.

### 2. 단축키와의 관계

`add-keyboard-shortcuts`의 `focusOf()`는 `role="separator"`를 이미 조절기로 봅니다(`CONTROL_ROLES`, 테스트 있음). 그래서 코드를 고치지 않아도 손잡이에 초점이 있을 때 방향키와 `Home`이 시점을 움직이지 않고 `Space`가 스케치를 실행하지 않습니다. 브라우저에서 확인합니다.

### 3. 펼치기는 넣지 않는다

스케치 펼치기(`#expand-sketch`)와 수업 정보 펼치기(`#expand-info`)는 넣지 않습니다(2026-12-11). 함께 들어갔던 것도 모두 뺍니다: `Workbench`의 펼친 상태와 `.panel[data-expanded]`의 배치, 스케치 값과 코드를 묶던 `.sketch-body`, 펼친 스케치 안에서 실행 줄을 따라가던 것(`CodePanel`, `src/lib/scroll.ts`의 `revealShift()`). `Workbench.tsx`, `CodePanel.tsx`, `LessonInfo.tsx`는 이 변경 전과 같습니다.

## Risks / Trade-offs

- [시리얼 모니터를 크게 해 두면 스케치 영역이 패널보다 길어져서, 실행했을 때 모니터의 아래쪽이 화면 밖에 남음. 폭 1440×900의 `blink`에서 150px일 때는 스케치가 모두 보이고, 480px일 때는 모니터의 아래 230px이 밖에 있음] → 실행할 때의 스크롤(`revealSketch`)은 전과 같이 스케치 머리와 "스케치 값"을 화면에 남기는 쪽을 택합니다. 사용자가 고른 높이라 그대로 두고, 손잡이를 두 번 누르면 기본 높이로 돌아갑니다.
- [저장하는 배치 값의 모양이 바뀜(`serialHeight`가 더해짐)] → `layoutOf()`가 없는 값과 엉뚱한 값을 기본 높이나 범위 안으로 읽고, 테스트로 고정합니다.
