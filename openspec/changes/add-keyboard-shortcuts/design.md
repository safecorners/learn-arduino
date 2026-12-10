# Design

## Context

- 키 처리는 두 곳에 있습니다. `Lab.tsx`의 `window` `keydown`이 `R`을 받고(입력 칸과 조합 키는 거름), `StageOverlay.tsx`가 조작 카드가 열려 있을 때 `Esc`를 받습니다.
- 3D 시점은 `Stage`가 `OrbitControls`로 다룹니다(`src/scene/stage.ts`). 정사영 카메라이고, 확대 범위는 `minZoom` 0.6 ~ `maxZoom` 5, 내려다보는 각도는 `maxPolarAngle`로 막혀 있습니다. 부드럽게 옮겨 가는 `flight`와 처음 시점으로 가는 `resetView(true)`가 있습니다.
- 실행은 `Workbench`의 `toggleRun()`이 합니다(소리 장치를 깨우고, 실행하면 코드가 보이게 패널을 내림). `Lab`은 수업마다 `Workbench`를 새로 만듭니다.
- 수업을 옮기는 것은 `next/link`입니다. 키로 옮기려면 주소를 코드에서 바꿔야 합니다.
- 폭 1100px 미만에서는 `.app`의 높이가 `auto`라 페이지 전체가 세로로 스크롤됩니다(`globals.css`).

## Goals / Non-Goals

**Goals:**
- 어느 키가 무슨 일을 하는지, 언제 양보하는지를 한곳에서 정하고 DOM 없이 테스트합니다.
- 누르고 있는 동안 시점이 화면을 그리는 박자에 맞춰 고르게 움직입니다.
- 뒤 변경(전류 흐름 `F`, 회로도 `C`)이 같은 자리에 키를 더할 수 있습니다.

**Non-Goals:**
- 단축키를 사용자가 바꾸는 설정.
- 마우스 조작과 터치 조작의 변경.

## Decisions

### 1. 판정은 순수 함수 하나로

새 `src/lib/shortcuts.ts`에 `shortcutOf(key, where)`를 둡니다. 입력은 키(`key`, 조합 키, `repeat`)와 초점이 있는 곳의 종류(`text` 글 쓰는 칸, `control` 그 키를 스스로 쓰는 조절기, `none`), 그리고 좁은 배치인지입니다. 출력은 `{ type: 'lesson', step: -1 | 1 }`, `{ type: 'run' }`, `{ type: 'reset' }`, `{ type: 'steer', axis, sign }` 또는 `null`입니다.

- 초점이 있는 곳의 종류는 `Lab`이 `event.target`에서 구합니다: `input`(글자를 받는 종류), `textarea`, `contenteditable`은 `text`, `button`, `a[href]`, `input[type=range|checkbox|radio]`, `[role=tab]`, `select`는 `control`.
- 글자 키는 `event.key`로 봅니다(자판 배열을 따름). `+`는 Shift 없이 누른 `=`와 숫자판의 `+`도 받습니다.
- 지금의 `R` 처리(입력 칸이면 모두 거름)는 이 함수로 옮기고, 슬라이더에 초점이 있을 때도 글자 키는 듣게 바뀝니다(스펙의 "슬라이더에 초점이 있을 때의 글자 키").

대안: 키마다 컴포넌트가 따로 `keydown`을 다는 방식. 양보 규칙이 흩어져 서로 어긋나기 쉬워서 택하지 않았습니다.

### 2. 누르고 있는 키는 `Stage`가 프레임마다 반영

`Stage`에 `steer(input | null)`을 더합니다. `input`은 `{ x, y, turn, zoom }`(각각 -1, 0, 1)이고, `frame()`이 `dt`만큼 시점을 옮깁니다.

- 이동: 화면의 오른쪽 · 위쪽 방향(카메라의 축)으로 `controls.target`과 카메라를 함께 옮깁니다. 빠르기는 화면 픽셀 기준(초당 3D 화면 높이의 절반쯤)이라 확대해도 같은 빠르기로 보입니다.
- 회전: `target`을 지나는 세로축 둘레로 카메라를 돌립니다(초당 90°쯤). 내려다보는 각도는 바꾸지 않습니다.
- 확대: `camera.zoom`에 초당 2배쯤의 비율을 곱하고 `controls.minZoom` ~ `maxZoom`으로 자릅니다.
- 시점 키가 눌리면 `flight`(부드럽게 옮겨 가던 것)를 멈춥니다. 사용자가 마우스로 시점을 잡았을 때와 같습니다.
- 계산은 `camera.ts`의 순수 함수(`orbitY`, `clampZoom` 등)로 빼서 테스트합니다.

`Lab`은 눌린 시점 키의 집합을 갖고 `keydown`/`keyup`마다 `stage.steer()`를 부릅니다. 창이 초점을 잃거나(`blur`) 탭이 가려지면 집합을 비워서, 키를 뗀 것을 놓쳐 시점이 계속 흐르는 일을 막습니다.

대안: `keydown`의 자동 반복마다 한 걸음씩 옮기는 방식. 반복이 시작되기 전의 멈칫거림과 운영체제마다 다른 반복 빠르기가 그대로 보여서 택하지 않았습니다.

### 3. 실행 키는 `Workbench`가 받는다

`toggleRun()`은 `Workbench` 안에 있고 그 수업의 실행기를 압니다. `Workbench`가 `window` `keydown`을 하나 달아 `shortcutOf()`가 `run`이라고 할 때 `toggleRun()`을 부릅니다. 스케치가 없는 수업(`lesson.code`가 없음)에서는 달지 않습니다. `Space`를 받았으면 `preventDefault()`로 페이지가 밀리는 것을 막습니다. `event.repeat`은 `shortcutOf()`가 거릅니다.

### 4. 수업 옮기기는 `useRouter().push()`

`Lab`이 이미 앞뒤 수업(`lessons[index ± 1]`)을 알고 있습니다. `[` `]`를 받으면 `lessonHref()`로 주소를 만들어 `router.push()`합니다. 뒤로 가기 기록은 "이전", "다음" 링크를 누른 것과 같게 남습니다. Next.js 16의 `useRouter` 문서(`node_modules/next/dist/docs/app/api-reference/functions/use-router.md`)를 읽고 씁니다.

### 5. 좁은 배치의 판정

CSS의 `@media (max-width: 1100px)`와 같은 조건을 `matchMedia`로 봅니다. 그 배치에서는 `Space`와 방향키를 `shortcutOf()`가 `null`로 돌려줘 브라우저의 스크롤이 그대로 됩니다.

## Risks / Trade-offs

- [3D 화면을 누른 뒤 초점이 앞서 누른 단추에 남아 방향키가 듣지 않을 수 있음] → 3D 화면을 누르면 초점이 문서로 돌아오는지 브라우저에서 확인하고, 남으면 캔버스를 누를 때 초점을 캔버스로 옮깁니다. `W` `A` `S` `D`는 이 경우에도 듣습니다.
- [한글 입력 상태에서는 `event.key`가 `ㅈ`, `ㅁ`처럼 와서 `W` `A` `S` `D`가 듣지 않음] → 글자 키는 `event.code`(`KeyW` …)도 함께 봅니다. `[` `]` `+` `−`는 `key`로만 봅니다.
- [시점 키로 장면을 화면 밖으로 밀어낼 수 있음] → 오른쪽 끌기로도 같은 일이 되고, `R`이나 `Home`으로 돌아옵니다. 따로 막지 않습니다.
- [`Space`가 "실행" 말고 다른 것을 기대하게 만드는 자리] → 조절기에 초점이 있으면 양보하므로 "누르고 있기" 단추와 체크 칸은 지금처럼 동작합니다.
