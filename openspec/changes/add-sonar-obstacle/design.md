# Design

## Context

- 초음파 센서 장치(`src/circuit/devices/sonar.ts`)는 센서, 자, 책을 한 장치 안에서 만들고 부품 카드는 "초음파 센서" 하나입니다. 책은 `buildEnv.draggable()`로 등록한 끌 수 있는 물체이고, 끌면 `buildEnv.setValue(distanceKey, cm)`를 부릅니다. `ping()`은 거리, 놓는 방법, 공기 온도로 왕복 시간을 만듭니다.
- 회로 계층은 장치 하나에 부품 하나를 둡니다: `Footprint.card`가 하나이고 부품 id는 회로의 key입니다(`partsOf()`, `src/circuit/views.ts`). 값은 `on: '<부품 id>'`로 카드에 붙습니다.
- `Pointer`(`src/scene/pointer.ts`)는 끌 수 있는 물체를 누르면 곧바로 잡습니다. 움직이지 않고 떼어도 고른 것으로 보지 않습니다. 끌 수 없는 부품은 5px 안에서 떼면 `onSelect(id)`를 부릅니다.
- 조작 카드가 뜨면 `StageOverlay`가 카드에 가려지지 않는 자리로 장면을 옮깁니다(`setInset()`, `focus()`).
- 장치의 `tick(dt)`는 스케치가 실행되는 동안에만 불립니다(`Runner.tick()` → `rig.update()`). 실행하지 않을 때는 `idle()`입니다.
- 수업의 `constrain(values, changed)`는 사용자가 값을 바꿀 때 불립니다.

## Goals / Non-Goals

**Goals:**
- 장치 하나가 부품 카드를 둘 낼 수 있게 회로 계층을 조금 넓힙니다. 다른 장치는 건드리지 않습니다.
- 스스로 오가기는 장치 안에서 스케치의 시간으로 움직여서 브라우저 없이 테스트합니다.
- 초음파 센서 수업 네 개가 같은 값과 같은 규칙을 함께 씁니다.

**Non-Goals:**
- 모양마다 다른 초음파 반사.
- 장애물을 회로의 독립된 장치로 떼어 내기(전선이 없고 센서 없이는 뜻이 없음).

## Decisions

### 1. 장치 하나에 딸린 부품

`Footprint`에 `extras?: { id: string; card: { name; icon; about } }[]`를, `Built`에 `parts?: Record<string, THREE.Object3D>`를 더합니다.

- `partsOf()`는 `extras`를 장치의 카드 바로 뒤에 부품으로 더합니다. 딸린 부품에는 전선이 없습니다(조작 카드의 "이어진 선"이 비어 있으면 그 칸을 그리지 않음).
- `mountCircuit()`은 `built.parts[id]`를 그 부품의 몸체로 등록합니다(점의 자리, 둘레 표시, 누르기).
- 초음파 센서는 `extras: [{ id: 'obstacle', card: { name: '장애물', … } }]`를 냅니다. id는 장치의 옵션(`obstacleId`, 기본 `'obstacle'`)이고, 값은 `on: 'obstacle'`로 붙습니다.
- 장애물 카드의 점은 장애물을 따라 움직입니다. 카드 자체는 장애물이 오가는 동안 다시 놓지 않습니다(시점이 바뀌거나 창 크기가 바뀔 때만 다시 놓는 지금의 규칙 그대로). 점과 카드를 잇는 선만 따라옵니다.

대안: 장애물을 회로의 key로 따로 선언(`obstacle: obstacle({ of: 'sonar' })`). 두 장치가 서로를 알아야 하고 수업 네 개의 선언이 길어져서 택하지 않았습니다.

### 2. 값

`src/lessons/day7/circuit.ts`가 네 수업이 함께 쓰는 값을 냅니다.

| key | 이름 | 카드 | 값 |
|---|---|---|---|
| `shape` (새 값) | 모양 | 장애물 | `book` 책(기본), `car` 자동차, `box` 상자, `ball` 공, `wall` 벽 |
| `distance` | 장애물까지의 거리 | 장애물 | 2~50cm |
| `target` | 놓는 방법 | 장애물 | 마주 봄, 비스듬히, 치움 |
| `sweep` (새 값) | 스스로 오가기 | 장애물 | 켬/끔. `sweepParam(true | false)`로 수업마다 기본값을 줌 |
| `temperature` | 공기 온도 | 초음파 센서 | 0~40°C |
| `intervalMs` | 측정 간격 | 스케치 값 + 초음파 센서(`pair`) | |

### 3. 모양

`src/scene/sonar.ts`에 `createObstacle(shape)`를 두고 모양마다 작은 모델을 만듭니다(상자와 원기둥, 구로 짠 단순한 모델. 자동차는 차체, 지붕, 바퀴 넷). 모든 모양은 **센서를 마주 보는 면이 원점**에 오게 만들어서, 장치는 모양과 상관없이 같은 자리 계산을 씁니다. 모양을 바꾸면 장치가 모델을 갈아 끼우고 끌 수 있는 물체와 부품 몸체의 등록은 그대로 둡니다(바깥 `Group`은 하나, 안의 모델만 바꿈). 올렸을 때의 이름표는 `<모양 이름> · 끌어서 거리를 바꿔요`입니다.

### 4. 스스로 오가기

장치가 `tick(dt)`에서 움직입니다.

- 상태: 지금 자리 `position`(cm, 소수), 방향 `direction`(-1 다가옴, +1 멀어짐). 실행을 시작할 때 `position = distance`, `direction = -1`.
- `sweep`이 켜져 있고 놓는 방법이 "치움"이 아니면 `position += direction × 6 × dt`. 5cm와 45cm에서 방향을 바꿉니다. 처음 자리가 범위 밖이면 범위 쪽으로 먼저 갑니다.
- `ping()`은 오가는 동안 `position`(소수)을 씁니다. 3D의 장애물도 `position`에 놓입니다.
- `Math.round(position)`이 바뀔 때마다 거리 값을 알립니다. 이때는 사용자가 바꾼 것이 아니므로 새 통로 `buildEnv.report(key, value)`를 씁니다: 값과 조절기는 바뀌지만 `constrain`, 코드 줄 강조, "사용자가 바꿨다"는 처리는 거치지 않습니다. 저장은 다른 값과 같은 길로 됩니다.
- 장치는 자기가 알린 값이 `setValues()`로 돌아올 때 `position`을 덮어쓰지 않습니다(알린 값과 같으면 무시).

꺼지는 규칙:
- 끌기: 장애물의 `start()`에서 `buildEnv.setValue(sweepKey, false)`.
- 조작 카드에서 거리를 바꿈: 네 수업의 `constrain`이 `changed === 'distance'`일 때 `sweep`을 끕니다. `circuit.ts`의 `holdObstacle(values, changed)`를 함께 쓰고, `parking-light`는 기준 거리의 맞물림과 이어 붙입니다.
- 장치가 알린 값은 `constrain`을 거치지 않으므로 스스로 꺼지지 않습니다.

`sonar`의 측정 기록은 `DISTANCE_LOG.row()`가 `values.sweep`이 켜져 있으면 `null`을 돌려줘 기록하지 않습니다.

대안: 화면 쪽(`Workbench`)에서 타이머로 거리 값을 바꾸는 방식. 스케치의 시간(멈춤, 빠르기)과 어긋나고 테스트하기 어려워서 택하지 않았습니다.

### 5. 끌 수 있는 부품 누르기

`Draggable`에 `select?: string`(부품 id)을 더합니다.

- 누르고 5px 안에서 떼면 끌기로 보지 않고 `onSelect(select)`를 부릅니다(지금은 아무 일도 없음). 5px을 넘으면 끌기가 시작되고, 그때 `onSelect(select, { dragging: true })`를 한 번 부릅니다.
- 끌기는 지금처럼 누른 순간부터 물체를 잡되(시점이 돌지 않게), 물체가 실제로 움직이는 것은 5px을 넘은 뒤입니다. 그래서 눌렀다 떼기만 해서는 거리가 바뀌지 않습니다.
- `StageOverlay`는 `dragging`인 동안 조작 카드만 띄우고 장면을 옮기는 일(`setInset()`, `focus()`)을 미룹니다. `Pointer`의 `onDragEnd`에서 한 번에 합니다.
- `select`가 없는 끌 수 있는 물체(가림판, 손전등, 시간 띠의 깃발)는 지금 그대로입니다.

### 6. 다른 변경과의 순서

`lessons-extra`의 "두 기준 거리"는 `add-part-card-sketch-values`도 고칩니다. 이 변경의 델타는 그 변경의 내용을 담은 채 시나리오의 말만 고친 것이므로, **`add-part-card-sketch-values`를 먼저 보관**합니다.

## Risks / Trade-offs

- [기본이 켜짐인 세 수업의 테스트와 시나리오는 장애물이 가만히 있다고 보고 쓴 것] → 테스트의 실행 도우미에 `sweep: false`를 주고, 오가는 경우의 테스트를 따로 더합니다. 스펙 시나리오에는 "스스로 오가기를 끄고"를 넣었습니다.
- [오가는 동안 1초에 여섯 번쯤 값이 저장됨] → 값 하나짜리 작은 저장이라 문제가 되지 않을 것으로 봅니다. 브라우저에서 프레임이 끊기는지 확인하고, 끊기면 오가는 동안의 저장을 멈출 때 한 번으로 줄입니다.
- [장애물 카드의 점이 오가는 동안 카드와 멀어지거나 다른 카드를 지나감] → 점과 선만 따라오게 하고, 브라우저에서 5cm와 45cm의 양 끝을 확인합니다. 보기 어려우면 장애물 카드의 점을 자의 먼 끝에 고정합니다.
- [예전에 저장한 값에는 `sweep`이 없음] → 수업의 기본값을 씁니다. `parking-alarm` 등을 예전에 쓰던 브라우저에서도 처음 실행하면 오갑니다.
- [눌렀다 떼기와 끌기의 구분(5px) 때문에 끌기 시작이 조금 늦게 느껴질 수 있음] → 5px을 넘는 순간 그동안의 이동을 한꺼번에 반영해 물체가 마우스 아래로 옵니다.
