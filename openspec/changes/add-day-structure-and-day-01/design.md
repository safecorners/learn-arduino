# Design

## Context

동기는 `proposal.md`의 Why를 봅니다. 지금 구조에서 이 설계가 풀어야 하는 제약은 다음과 같습니다.

- 수업은 `Lesson` 한 종류이고 `mount(stage, values)`가 3D 부품, 전선, 동작을 모두 손으로 만듭니다. 배선 표(`lesson.wiring`)는 3D 전선과 따로 적혀 있어서 둘이 어긋나도 알 수 없습니다.
- 수업 목록은 한 줄(`lessons: Lesson[]`)이고, `/lessons/[id]`와 localStorage 키(`values`, `done`)가 수업 id에 묶여 있습니다.
- 보드에는 5V 핀이 하나, GND 핀이 셋(`GND.1`은 디지털 쪽, `GND.2`·`GND.3`은 전원 쪽)입니다.
- 3D 부품을 만드는 함수는 `document`(캔버스 텍스처)가 필요해서 Node에서 부를 수 없습니다. `three`를 import하는 것 자체는 됩니다.
- 테스트가 없습니다.

## Goals / Non-Goals

**Goals:**
- 2~9일차의 스케치 24개를 같은 방식으로 올릴 수 있는 뼈대를 만든다.
- 3D 전선과 배선 표가 어긋날 수 없게 한다.
- 수업의 동작(스케치 한 줄 한 줄)을 3D 없이 테스트한다.
- 기존 수업 `meet`, `knob`, `servo`는 동작을 바꾸지 않는다.

**Non-Goals:**
- 3D 직접 조작(4일차), 버튼과 접점 튐(6일차), 소리(7일차)는 그 일차의 변경에서 만든다.
- 5V나 GND가 모자랄 때 전원 레일로 나누는 일은 2일차(GND)와 7일차(5V)에서 만든다. 이번에는 핀이 모자라면 오류를 낸다.
- `servo`를 회로 선언으로 바꾸는 일, 눕혀 꽂는 점퍼선의 일반화, `Stage.setView`의 브레드보드 표시 인자는 7일차에서 한다. 이번 변경에서는 쓸 곳이 없다.
- C 코드를 해석하지 않는다.

## Decisions

### 1. 주소는 그대로 두고 묶음(`Unit`)으로 감싼다
`units: Unit[]`을 만들고 `lessons = units.flatMap(u => u.lessons)`를 그대로 내보냅니다. `/lessons/[id]`, `generateStaticParams`, localStorage 키가 모두 그대로라 옮길 데이터가 없습니다.
- 대안: `/day/1/lessons/blink` 같은 중첩 주소. 수업을 다른 일차로 옮길 때마다 주소가 바뀌고(`servo`가 그렇습니다) 저장 키도 옮겨야 해서 버렸습니다.

### 2. 수업은 두 종류: `SceneLesson`과 `CircuitLesson`
- `SceneLesson`: 지금 방식 그대로 `mount(ctx)`가 직접 만듭니다. `meet`, `knob`, `servo`가 남습니다. 시그니처만 `mount(stage, values)`에서 `mount({ stage, values, setValue })`로 바꿉니다.
- `CircuitLesson`: `circuit`(장치 선언)과 `program(ctx)`(동작)만 씁니다. 새 수업은 모두 이쪽입니다.
- 대안: 기존 수업까지 한 번에 회로 선언으로 바꾸기. `servo`의 신호 구슬과 각도판, `meet`의 보드 가리키기는 선언으로 표현할 이득이 없고 위험만 커서 버렸습니다.

### 3. 장치(`DeviceSpec`)는 세 가지를 따로 준다
- `footprint(view)`: 순수 데이터. 보드로 가는 선(`leads`), 브레드보드에 꽂는 다리(`legs`), 배선 탭의 안내 글.
- `create(env)`: 3D 없이 동작하는 장치. 수업 동작이 쓰는 `handle`(예: `led.set(1)`)을 줍니다. handle은 자기 핀 상태를 스스로 알립니다.
- `build(view, env)`: 3D 부품. 브라우저에서만 부릅니다. 만든 뒤에는 handle이 부품도 함께 움직입니다.

이렇게 나누면 배선 계획과 수업 동작을 Node에서 테스트할 수 있습니다. 이번 변경의 장치는 `trafficLight`(신호등 모듈 ↔ LED + 220Ω)와 `led`(브레드보드 보기에만 있는 낱개 LED) 둘입니다.

### 4. 배선 계획 하나에서 3D 전선과 배선 표를 만든다
`planWiring(circuit, view)`가 모든 장치의 `leads`를 모아 보드 핀을 정하고(`GND`는 장치가 디지털 핀을 쓰면 `GND.1`, 아니면 `GND.2`부터), 전선 색을 정합니다(5V 빨강, GND 검정, 나머지는 장치가 정한 색). 그 결과(`PlannedWire[]`)를 조립 코드는 3D 전선으로, 배선 탭은 표로 그립니다. 같은 핀을 두 번 쓰거나 5V가 둘 이상 필요하면 오류를 냅니다.
- 대안: 지금처럼 따로 적고 테스트로 비교하기. 어긋남을 뒤늦게 잡을 뿐 없애지는 못해서 버렸습니다.

### 5. 브레드보드 회로는 그물(netlist)로 검사한다
`src/circuit/netlist.ts`가 브레드보드의 이어진 구멍 묶음(세로 5칸, 전원 레일)을 기준으로 없는 구멍, 겹친 구멍, 양 다리가 같은 묶음에 꽂힌 부품, 다른 핀끼리 만나는 묶음, 하나만 꽂힌 묶음을 찾습니다. 격자 상수는 `src/scene/parts.ts`에서 `src/scene/grid.ts`(three 없음)로 옮겨 3D와 검사가 같은 값을 씁니다.

### 6. 보기는 전역 선택 하나, 수업은 지원하는 보기의 순서를 정한다
`arduino-lab:view`에 학생이 고른 보기를 저장합니다(고른 적이 없으면 `null`). 실제 보기는 `resolveView(lesson, 저장값)`: 저장값을 수업이 지원하면 그것, 아니면 수업의 첫 보기입니다. `circuit`은 `['breadboard', 'module']`이라 처음에는 브레드보드로 열립니다(원본이 낱개 LED를 먼저 설명합니다).
- 보기를 바꾸면 `Workbench`의 조립 effect가 다시 돌아 부품을 새로 만듭니다. `key`에는 넣지 않아서 탭과 실험 값은 남습니다.
- 3D 시점: 브레드보드 보기는 `bench`, 모듈 보기는 `direct`, 그 보기에 전선이 하나도 없으면 `board`입니다. 마지막 경우 전환 단추 이름이 "보드만"입니다.
- 실험 값에 `view`를 적으면 그 보기에서만 보입니다(`blink`의 LED 색).

### 7. 스케치는 제너레이터로 옮겨 쓴다 (`createProgram`)
```ts
program: (ctx) => createProgram(ctx, {
  *loop(a) {
    a.line('digitalWrite(LED_BUILTIN, HIGH)'); led.set(1);
    yield* a.delay(Number(a.values.onMs), 'delay(', 0);
    a.line('digitalWrite(LED_BUILTIN, LOW)'); led.set(0);
    yield* a.delay(Number(a.values.offMs), 'delay(', 1);
  },
})
```
- 실행기는 가상 시간을 가집니다. 프레임마다 지난 시간만큼 진행하고, `yield`한 ms만큼 기다립니다. `a.millis()`는 코드가 실행되는 그 순간의 가상 시간입니다. 기다리지 않고 끝난 `loop()`는 한 바퀴에 1ms를 쓴 것으로 칩니다(멈추지 않는 반복을 막습니다).
- `a.line()`은 바로 강조하지 않고 모아 두었다가, 다음 `delay()`의 앞부분에 차례로(한 줄에 최대 120ms) 보여 준 뒤 `delay` 줄을 강조합니다. 지금 `blink`가 `Timeline`으로 하던 일을 일반화한 것이고, 강조는 보여 주기일 뿐 동작 시간은 바꾸지 않습니다.
- 대안: 단계 목록(`[줄, 지연, 동작]`). `for`, `if`, 조기 `return`이 있는 뒤 일차의 스케치를 자연스럽게 못 옮겨서 버렸습니다. 기존 `Timeline`은 `meet`, `knob`이 쓰므로 남깁니다.

### 8. 스케치 없는 수업은 `code`가 없다
`code`를 선택 항목으로 바꿉니다. 없으면 스케치 영역을 그리지 않고, `program()`이 돌려준 `setValues`가 처음 한 번과 값이 바뀔 때마다 불려 회로를 바로 고칩니다. `circuit` 수업이 쓰는 두 가지 조작을 회로 문맥에 둡니다: `ctx.wire('lamp.r').setPlugged(false)`(전선 빼기), `ctx.board.setPower(false)`(USB 전원).

### 9. 주석 속의 값은 `derive`로 만든다
`blink_timing.ino`의 주석(`// 0.2초 켜진 상태로 기다리기`)은 값에서 나온 수입니다. 수업에 `derive(values)`를 두어 템플릿에만 쓰는 값(`onSec = onMs / 1000`)을 만들고, 코드 패널은 실험 값이 아닌 자리표시자를 단추가 아닌 글자로 그립니다. 기본값에서는 원본과 글자가 같고, 값을 바꾸면 주석도 따라 바뀝니다.
- 대안: 주석을 고정 글자로 두기(값을 바꾸면 틀린 설명이 됨), 주석에서 수를 빼기(원본과 달라짐). 둘 다 버렸습니다.

### 10. 완료 판정은 한 곳에서
`src/lib/progress.ts`의 `isComplete(lesson, done, checks)`: 스케치가 있으면 `done`에 있을 때, 없으면 확인 항목을 모두 체크했을 때입니다. 목록의 ✓, 묶음 머리글의 수, 위쪽 진도가 모두 이 함수를 씁니다. 확인 체크는 `arduino-lab:checks`(`수업 id → 체크한 항목 id[]`)에 저장합니다.

### 11. 테스트는 Node에서, 3D 없이
`vitest`(환경 `node`, `@` 별칭)만 추가합니다. 테스트는 `footprint`, `planWiring`, 그물 검사, `create()`로 만든 장치와 `program()`만 쓰고 `build()`는 부르지 않습니다. 원본 스케치는 `scripts/sync-sketches.mjs`로 원본 MDX에서 뽑아 `src/lessons/__fixtures__/sketches/`에 두고 글자 그대로 비교합니다.
- Next 문서(`guides/testing/vitest.md`)는 jsdom과 Testing Library를 함께 권하지만, 이번 테스트는 컴포넌트를 그리지 않으므로 넣지 않습니다. 화면은 브라우저에서 확인합니다.

### 12. 신호등 모듈의 모양
약 50×20mm 기판에 5mm LED 3개(머리핀 쪽부터 G, Y, R)와 4핀 머리핀(GND, R, Y, G)이 세로로 서 있습니다. 점퍼선은 보드 핀과 같은 방식(세워 꽂기)으로 꽂으므로 지금의 `createWire`를 그대로 씁니다. 디지털 핀을 쓰면 보드 뒤쪽 옆에, 전원 핀만 쓰면 앞쪽 옆에 놓아 전선이 보드를 가로지르지 않게 합니다.

## Risks / Trade-offs

- [변경이 크다: 타입, 화면, 새 계층이 한 번에 들어감] → 커밋을 "동작이 안 바뀌는 정리 → 묶음과 체크 → 회로 계층 → 1일차 → 문서"로 나누고, 기존 수업은 손으로 다시 확인합니다.
- [`blink`의 스케치와 기본값이 바뀜] → 원본과 맞추는 것이 이 작업의 목적입니다. 저장해 둔 `onMs`, `offMs`, `color`는 키가 같아 그대로 쓰입니다.
- [첫 화면이 스케치 없는 수업] → "확정할 것"에 올렸습니다. 바꾸려면 `src/app/page.tsx` 한 줄입니다.
- [빠른 반복에서 실행 줄 강조가 프레임마다 바뀌어 깜빡일 수 있음] → 1일차에는 해당 없음. `delay(10)` 반복이 처음 나오는 3일차에서 강조 유지 시간을 넣습니다.
- [시리얼 모니터에 시뮬레이터의 안내("D13 → HIGH")와 스케치의 출력이 섞임] → 1일차 스케치는 시리얼을 쓰지 않아 지금 동작을 유지합니다. 스케치가 처음 `Serial`을 쓰는 4일차에서 둘을 구분합니다.
- [LED마다 점광원이 있어 신호등은 광원 3개] → 광원 수는 수업을 열 때만 바뀌므로 셰이더 재컴파일은 그때 한 번입니다. 느리면 2일차에서 발광 재질과 빛 번짐만 쓰도록 바꿉니다.
- [좁은 화면(1100px 아래)에서 묶음이 늘어남] → 묶음은 옆으로 미는 단추 줄로, 펼친 묶음의 수업은 그 아래 한 줄로 보여 줍니다.

## Migration Plan

- 저장 데이터 이관은 없습니다. 새 키(`checks`, `view`)는 없으면 기본값으로 시작합니다.
- 되돌리기는 PR을 되돌리면 됩니다. 새 키는 남아도 이전 버전이 읽지 않습니다.
