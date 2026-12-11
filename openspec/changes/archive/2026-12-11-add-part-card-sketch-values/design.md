# Design

## Context

- 값의 자리는 `src/lib/controls.ts`의 `routeParams()`가 정합니다. `on: '<부품>'`이 붙은 값은 그 부품이 화면에 있으면 조작 카드(`byPart`)에만, 측정 기록의 기준값은 `measure`에, 나머지는 `sketch`에 갑니다. 한 값은 한 곳에만 나옵니다.
- 조절기는 `ParamControl`이 그리고 DOM id는 `param-<key>`입니다. 코드의 값 단추와 `revealParam()`이 이 id로 조절기를 찾습니다.
- 조작 카드(`Inspector`)의 "기본값"(`#reset-part`)은 `byPart[부품]`의 값을, "스케치 값"의 "기본값"(`#reset-values`)은 조작 카드에 놓이지 않은 값 모두(지금 보이지 않는 값과 측정 기록의 기준값 포함)를 되돌립니다.
- 값을 바꾸면 `CodePanel`이 바뀐 코드 줄이 보이는 곳까지 스크롤합니다(`scrollIntoView`). 넓은 배치에서는 수업 패널만, 좁은 배치(폭 1100px 이하)에서는 페이지가 움직입니다.
- 값이 서로 맞물리는 수업은 `constrain(values, changed)`를 씁니다(`light-servo-map`, `parking-light`, `millis-concept`).

## Goals / Non-Goals

**Goals:**
- 수업이 값마다 "짝인 부품"을 한 줄로 적으면 두 곳에 보입니다. 화면 코드는 수업을 모릅니다.
- 값은 여전히 하나입니다(`values[key]`). 두 조절기는 같은 값을 보여 줄 뿐입니다.
- 3D 화면을 쓸 수 없을 때는 지금처럼 한 번만 나옵니다.

**Non-Goals:**
- 카드 안에서 값의 묶음을 나누는 제목.
- 값의 저장 모양 바꾸기.

## Decisions

### 1. `pair`: 조작 카드에도 보일 부품

`ParamBase`에 `pair?: string | string[]`을 더합니다. `on`(그 부품의 카드에만 나오는 값)과는 뜻이 다릅니다.

- `pair`는 `sketch`에 그대로 남고, 적힌 부품 가운데 **화면에 있는 첫 부품**의 `byPart`에도 들어갑니다. 배열은 보기에 따라 부품이 달라지는 수업을 위한 것입니다(`blink`: `['led', 'board-led']`).
- 짝인 부품이 화면에 없으면(보기에 따라 없거나 3D 화면을 쓸 수 없음) `sketch`에만 나옵니다.
- `on`과 `pair`를 함께 적을 수 없습니다(테스트로 막습니다).
- `routeParams()`가 돌려주는 모양은 그대로이고, 한 값이 `sketch`와 `byPart`에 함께 들어갈 수 있게 됩니다.
- `byPart` 안의 순서: 그 부품만 조작하는 값(`on`)이 먼저, 짝인 스케치 값(`pair`)이 그 뒤입니다(각각은 수업이 값을 적은 순서). 제안할 때는 수업이 적은 순서 그대로 두려 했는데, 구현해 보니 카드 23개에서 직접 조작하는 값이 코드의 상수 아래로 밀렸습니다(버튼 카드의 "누르고 있기"가 `PRESSED`와 디바운싱 시간 아래, 초음파 센서의 거리가 측정 간격 아래). 카드를 여는 까닭이 그 조작이라서 순서를 바꿨습니다. 수업 파일의 값 순서를 바꾸는 방법은 3D 화면을 쓸 수 없을 때의 "스케치 값" 순서와 테스트가 함께 바뀌어서 택하지 않았습니다.

대안: `on`에 "패널에도 보임" 표시를 더하는 방식. 이미 `on`이 붙은 값(가림판, 거리)은 스케치에 들어가지 않는 값이라 뜻이 섞여서 택하지 않았습니다.

### 2. 같은 값의 조절기 두 개

`ParamControl`에 `scope`(`'panel' | 'card'`)를 더해 id를 `param-<key>`(패널, 지금 그대로)와 `card-param-<key>`(조작 카드)로 나눕니다(`paramId()`). 조작 카드에만 있는 값도 카드에서는 `card-param-`을 씁니다. 조절기를 찾는 곳(`revealParam()`, 카드의 초점 옮기기)은 id가 아니라 그 영역 안의 `.param-row[data-param]`으로 찾아서 그대로 맞습니다.

### 3. 기본값의 범위

- 조작 카드: `byPart[부품]`의 값 전부(짝인 스케치 값 포함).
- "스케치 값": 조작 카드에만 있는 값을 뺀 모두(짝인 값 포함. 바로 아래 줄).
- 짝인 값은 두 "기본값" 어느 쪽으로도 돌아갑니다.
- "스케치 값"의 "기본값"이 되돌리는 것은 `panelKeys()`가 정합니다: 조작 카드에만 있는 값을 뺀 모두(지금 보이지 않는 값, 측정 기록의 기준값 포함. 전부터 그랬음).
- 되돌리는 일은 `resetValues()`가 합니다. 먼저 적어 준 값을 모두 기본값으로 바꾸고, 그 뒤에 값마다 `constrain`을 거칩니다. 하나씩 되돌리면서 맞추면 아직 되돌리지 않은 값에 맞추느라 방금 되돌린 값이 다시 밀립니다(`millis-concept`: 지금 시각을 6500으로 되돌렸는데 옛 켠 시각 8000에 맞춰 도로 올라감. 검토에서 나온 문제). 되돌린 값은 기본값 그대로이고(기본값끼리는 이미 맞물려 있음), 되돌리지 않은 값이 그것과 어긋나면 그쪽이 따라옵니다. 테스트가 값이 맞물린 수업 넷의 모든 카드와 "스케치 값"에 대해, 임의의 상태에서 되돌린 값이 기본값인지 확인합니다.

### 4. 코드의 값 단추

`showControl(key)`는 수업 패널(`sketch`나 측정 기록)에 있는 값이면 지금처럼 패널의 조절기로 갑니다. 패널에 없고 `byPart`에만 있는 값(부품만 조작하는 값)일 때만 조작 카드를 엽니다. 스펙 `sketch-simulation`의 "코드의 값을 누른다"가 그대로 유지됩니다.

### 5. 짝의 목록

`docs/reference-app-comparison.md` 5절의 "값과 부품의 짝"을 그대로 옮깁니다.

| 부품(id) | 값 | 수업 |
|---|---|---|
| L LED(`board-led`) | `interval` | `meet` |
| LED(`led`) / L LED(`board-led`) | `onMs`, `offMs` | `blink` |
| 신호등 · LED(`lamp`) | `onMs`, `offMs` | `traffic-red-blink` |
| | `redMs`, `greenMs`, `yellowMs`, `restMs` | `traffic-sequence`, `traffic-pattern` |
| | `brightness` / `stepMs`, `pauseMs` / `upMs`, `downMs` | `pwm-brightness` / `pwm-fade-up` / `pwm-breathe` |
| | `interval` | `millis-interval-blink`, `millis-traffic-red` |
| | `redInterval`, `yellowInterval`, `greenInterval` | `millis-traffic-independent` |
| | `threshold`, `compare` | `smart-light-condition`, `smart-streetlight` |
| | `nearDistance`, `farDistance` | `parking-light` |
| LED(`led`) | `threshold` | `knob`(켜기/끄기 방식일 때만 보임) |
| 조도센서(`sensor`) | `intervalMs` | `light-sensor-read`, `light-measure`, `smart-light-measure`, `smart-light-condition`, `smart-streetlight`, `light-servo-map` |
| | `lightMin`, `lightMax` | `light-servo-map` |
| 버튼(`button`) | `intervalMs` | `button-module-read` |
| | `pressedLevel` | `button-toggle-edge` |
| | `pressedLevel`, `debounceMs` | `button-toggle-debounce`, `door-button-debounce`, `door-basic`, `door-extend` |
| 초음파 센서(`sonar`) | `intervalMs` | `sonar`, `parking-alarm`, `servo-gate`, `parking-light` |
| 능동부저(`buzzer`) | `soundTime`, `pauseTime`, `buzzerOn` | `active-buzzer` |
| | `alarmDistance`, `compare`, `buzzerOn` | `parking-alarm` |
| 서보(`servo`) | `minAngle`, `centerAngle`, `maxAngle`, `holdMs` | `servo` |
| | `minAngle`, `maxAngle` | `light-servo-map` |
| | `thresholdDistance`, `compare`, `closedAngle`, `openAngle` | `servo-gate` |
| | `closedAngle`, `openAngle`, `openDuration` | `door-basic`, `door-extend` |
| 시간 띠(`clock`) | `changedAt`, `wait` (`now`는 이미 `on: 'clock'`) | `millis-concept` |

값의 key와 부품 id는 구현할 때 수업 파일에서 다시 확인하고, 테스트가 "짝으로 적은 부품이 그 수업의 어느 보기에든 있다"를 모든 수업에 대해 확인합니다.

### 6. 서보 각도의 맞물림

`servo-test.ts`에 `constrain`을 더합니다. 바꾼 값은 그대로 두고 나머지를 맞춥니다.

- `minAngle`을 바꿈: `centerAngle = max(centerAngle, minAngle)`, `maxAngle = max(maxAngle, centerAngle)`.
- `maxAngle`을 바꿈: `centerAngle = min(centerAngle, maxAngle)`, `minAngle = min(minAngle, centerAngle)`.
- `centerAngle`을 바꿈: `minAngle = min(minAngle, centerAngle)`, `maxAngle = max(maxAngle, centerAngle)`.

각도가 아닌 값(`holdMs`)을 바꿀 때는 아무것도 하지 않습니다. 예전에 저장해 둔 어긋난 각도가 관계없는 값을 바꿨다고 한 값으로 뭉치지 않게 하려는 것입니다.

각도판에 칠하는 범위(`servoParts(['minAngle', 'maxAngle'])`)는 늘 작은 값에서 큰 값으로 그려집니다.

### 7. 카드에서 바꾼 값과 코드의 스크롤

`Flash`에 바꾼 곳(`from: 'panel' | 'card'`)을 싣습니다. 조작 카드에서 바꿨고 코드가 페이지와 함께 스크롤되는 배치(코드의 조상 가운데 따로 스크롤되는 영역이 없음)라면 `CodePanel`은 스크롤하지 않고 줄만 강조합니다. 이 판단은 `src/lib/controls.ts`의 `followsChange(from, ownScroller)`에 두고 테스트로 고정합니다(화면에서의 동작은 브라우저로만 확인됨). 전에는 카드에 코드에 닿는 값이 없어서 생기지 않던 문제로, 그대로 두면 좁은 화면에서 카드의 값을 건드릴 때마다 페이지가 코드 쪽으로 끌려가 카드와 3D 화면이 화면 밖으로 나갑니다. 넓은 배치에서는 지금처럼 수업 패널이 바뀐 줄을 보여 줍니다. 수업 패널에서 바꿀 때의 동작은 그대로입니다.

## Risks / Trade-offs

- [카드가 길어짐: 버튼 카드 네 줄, 초음파 센서 카드 네 줄] → 조작 카드는 이미 안에서 스크롤됩니다. 초음파 센서 카드는 다음 변경(`add-sonar-obstacle`)에서 둘로 나눕니다. 폭 390px에서 카드가 화면을 넘지 않는지 브라우저에서 확인합니다.
- [같은 조절기가 두 곳에 있어 읽기 도구가 같은 이름을 두 번 읽음] → 카드는 `aria-label`이 있는 영역 안에 있어서 구분됩니다. id는 겹치지 않습니다.
- [수업 28개쯤의 값에 짝을 적다가 빠뜨리거나 잘못 적음] → 표를 테스트의 기대값으로 옮겨 수업마다 `byPart`를 확인합니다.
- [저장해 둔 어긋난 서보 각도] → 열 때 고치지 않습니다. 다음에 각도를 바꾸면 맞춰지고, 그 전에도 스케치는 적힌 값대로 움직입니다.
- [좁은 화면의 조작 카드는 몸통이 낮아(390px에서 139px) 짝인 스케치 값이 카드 안 스크롤 뒤에 있음] → 카드 안에서 밀어 볼 수 있습니다. 부품만 조작하는 값이 먼저 보이는 것이 맞다고 보고 그대로 둡니다.
- [`millis-concept`의 시간 띠 카드가 세 줄이 되어 낮은 화면(1024×768)에서 카드 아래의 장면이 좁아짐] → 넓은 화면에서는 문제없습니다. `docs/TASKS.md`의 R2 메모에 남깁니다.
