# Design

## Context

- 값의 자리는 `src/lib/controls.ts`의 `routeParams()`가 정합니다. `on: '<부품>'`이 붙은 값은 그 부품이 화면에 있으면 조작 카드(`byPart`)에만, 측정 기록의 기준값은 `measure`에, 나머지는 `sketch`에 갑니다. 한 값은 한 곳에만 나옵니다.
- 조절기는 `ParamControl`이 그리고 DOM id는 `param-<key>`입니다. 코드의 값 단추와 `revealParam()`이 이 id로 조절기를 찾습니다.
- 조작 카드(`Inspector`)의 "기본값"(`#reset-part`)은 `byPart[부품]`의 값을, "스케치 값"의 "기본값"(`#reset-values`)은 `sketch`의 값을 되돌립니다.
- 값이 서로 맞물리는 수업은 `constrain(values, changed)`를 씁니다(`light-servo-map`, `parking-light`).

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
- `routeParams()`가 돌려주는 모양은 그대로이고, 한 값이 `sketch`와 `byPart`에 함께 들어갈 수 있게 됩니다. `byPart` 안의 순서는 수업이 값을 적은 순서입니다.

대안: `on`에 "패널에도 보임" 표시를 더하는 방식. 이미 `on`이 붙은 값(가림판, 거리)은 스케치에 들어가지 않는 값이라 뜻이 섞여서 택하지 않았습니다.

### 2. 같은 값의 조절기 두 개

`ParamControl`에 `scope`(`'panel' | 'card'`)를 더해 id를 `param-<key>`(패널, 지금 그대로)와 `card-param-<key>`(조작 카드)로 나눕니다. 조작 카드에만 있는 값도 카드에서는 `card-param-`을 씁니다. 지금 `param-<key>`로 카드의 조절기를 찾던 곳(`showControl`)은 새 id로 고칩니다.

### 3. 기본값의 범위

- 조작 카드: `byPart[부품]`의 값 전부(짝인 스케치 값 포함).
- "스케치 값": `sketch`의 값 전부(짝인 값 포함).
- 짝인 값은 두 "기본값" 어느 쪽으로도 돌아갑니다. 되돌린 뒤에는 `constrain`을 거치지 않습니다(기본값끼리는 이미 맞물려 있음을 테스트로 확인).

### 4. 코드의 값 단추

`showControl(key)`는 `sketch`에 있는 값이면 지금처럼 패널의 조절기로 갑니다. `sketch`에 없고 `byPart`에만 있는 값(부품만 조작하는 값)일 때만 조작 카드를 엽니다. 스펙 `sketch-simulation`의 "코드의 값을 누른다"가 그대로 유지됩니다.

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

각도판에 칠하는 범위(`servoParts(['minAngle', 'maxAngle'])`)는 늘 작은 값에서 큰 값으로 그려집니다.

## Risks / Trade-offs

- [카드가 길어짐: 버튼 카드 네 줄, 초음파 센서 카드 네 줄] → 조작 카드는 이미 안에서 스크롤됩니다. 초음파 센서 카드는 다음 변경(`add-sonar-obstacle`)에서 둘로 나눕니다. 폭 390px에서 카드가 화면을 넘지 않는지 브라우저에서 확인합니다.
- [같은 조절기가 두 곳에 있어 읽기 도구가 같은 이름을 두 번 읽음] → 카드는 `aria-label`이 있는 영역 안에 있어서 구분됩니다. id는 겹치지 않습니다.
- [수업 28개쯤의 값에 짝을 적다가 빠뜨리거나 잘못 적음] → 표를 테스트의 기대값으로 옮겨 수업마다 `byPart`를 확인합니다.
- [저장해 둔 어긋난 서보 각도] → 열 때 고치지 않습니다. 다음에 각도를 바꾸면 맞춰지고, 그 전에도 스케치는 적힌 값대로 움직입니다.
