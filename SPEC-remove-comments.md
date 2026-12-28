# Spec Delta: remove-comments (코드에서 주석을 없애고 이름과 구조로 옮기기)

Status: 2026-12-28에 쓰고 같은 날 구현 · 브랜치 `refactor/remove-comments`(`main`의 `8210e40` 위) · 여기에 없는 규칙은 `AGENTS.md`를 따릅니다

## 목표

코드에 주석이 없고, 주석이 하던 설명은 이름, 타입, 테스트 제목이 합니다. 동작과 화면은 그대로입니다.

## 지금 상태 (`8210e40`)

`src`, `scripts`, 확인 스킬의 스크립트, 설정 파일 114개에 주석 묶음이 1,371곳 있습니다(붙어 있는 주석은 한 묶음으로 셈). 줄로는 2,001줄이고 `src`의 14,528줄 가운데 일곱 줄에 한 줄꼴입니다. 대부분은 이름이 말하지 못한 뜻을 대신 적은 글입니다.

```ts
const HUG = 28; // 이만큼 안에 다른 부품이 있으면 그 부품에 붙은 이름표처럼 보여요 (px)
```

## 새 상태

- 범위 안의 파일에 주석이 없습니다. 범위는 `src`, `scripts`, `.claude/skills/verify-arduino-lab/scripts`, `.claude/skills/verify-sketch-timing`, `next.config.ts`, `vitest.config.ts`의 `.ts` · `.tsx` · `.mjs` · `.css`입니다.
- 주석이 이름에 없는 뜻을 적고 있던 곳은 이름을 바꾸거나 상수, 함수로 뽑아 그 뜻을 이름에 담습니다.
- 테스트가 주석이 다시 생기는 것을 막습니다(`src/comments.test.ts`).

주석으로 세지 않는 것

- 스케치 템플릿 안의 `//`. 문자열이고, 원본 `.ino`와 글자 하나까지 같아야 합니다.
- 컴파일러에게 하는 말(`@ts-expect-error` 따위)과 `#!` 줄. 지금 코드에는 `#!` 줄 하나뿐입니다.

범위 밖

- `docs/`, `vendor/`, `src/lessons/__fixtures__/sketches/`(원본을 복사하거나 스크립트가 만든 파일), 내려받은 스킬(`skills-lock.json`이 관리), 마크다운.

## 고친 방법과 고른 까닭

두 단계로 나눕니다. 걷어내기와 이름 바꾸기를 섞으면 걷어내기가 동작을 바꾸지 않았다는 것을 증명할 수 없습니다.

1. **걷어내기.** `scripts/comments.mjs --strip`이 파서(vite가 싣고 오는 oxc)가 알려 주는 주석 자리만 지웁니다. 정규식으로 지우면 스케치 템플릿과 셰이더 문자열 안의 `//`까지 지웁니다. 이 단계는 프로그램을 바꾸지 않고, 아래 "성공 기준"의 견주기로 확인합니다.
2. **이름과 구조로 옮기기.** 걷어낸 주석을 하나씩 보고, 코드가 그 뜻을 이미 말하면 그대로 두고, 말하지 못하면 이름을 바꾸거나 뽑습니다. 폴더마다 나눠서 하고, 방법과 울타리는 `tasks/plan.md`에 있습니다.

주석을 `README.md`나 다른 문서로 옮겨 적지 않습니다. 문서로 옮긴 주석은 코드와 더 쉽게 어긋납니다.

끼어드는 자리

- `scripts/comments.mjs`: 주석을 찾고(`node scripts/comments.mjs`), 걷어냅니다(`--strip`).
- `src/comments.test.ts`: 범위 안에 주석이 없는지 봅니다. `npm test`에 들어 있습니다.
- `AGENTS.md`: "코드 주석은 한국어 해요체" 규칙을 "주석을 쓰지 않는다"로 바꿉니다. `README.md`: 스크립트 목록.

## 성공 기준

- `node scripts/comments.mjs`가 0으로 끝납니다(남은 주석 없음).
- 1단계: 파일마다 걷어내기 전과 뒤의 문법 트리(타입 포함, 자리 정보 제외)와 옮겨진 JS가 같습니다. 프로덕션 빌드의 브라우저 번들(`.next/static`의 JS · CSS)이 바이트까지 같습니다.
- 2단계: 파일마다 문자열, 숫자, 템플릿, JSX 글자가 1단계 뒤와 같습니다(테스트 제목과 셰이더 안의 주석 줄 제외).
- `npm run check` 통과. 테스트는 544개에 주석 검사 3개가 더해집니다.
- 브라우저: `verify-arduino-lab`의 여정 넷이 통과합니다.

바뀌면 안 되는 것

- 화면의 글, 스케치의 글자, 수업 id와 주소, localStorage 키(`arduino-lab:*`), CSS 클래스 · id · `data-*`, DOM id.
- 수업과 회로를 선언할 때 쓰는 낱말(`src/lessons/types.ts`, `src/circuit/types.ts`의 필드 이름)과 태그 `all-lessons-2026-12-11`의 수업이 쓰는 이름. 되살릴 수업이 이 이름으로 적혀 있습니다.
- 처음에는 다른 폴더가 쓰는 export 이름도 모두 묶어 두었습니다. 폴더별 작업을 마친 뒤, 태그의 수업이 쓰지 않는 것만 마지막 커밋(`e0d8a62`)에서 한꺼번에 바꿨습니다(`Selectable` → `Pointable` 따위. 목록은 `tasks/todo.md`의 "스펙에 없어서 정한 것"). 태그가 쓰는 `finish`와 `spotAt`은 그대로입니다. 타입이 없는 `userData` 키는 하나(`unmeasured` → `ignoredByFit`)를 바꿨고, 태그에는 이 키가 없습니다.

## 확인한 것 (2026-12-28)

1단계 (`bf36b6f`)

- 범위 안의 파일 114개마다 걷어내기 전과 뒤의 문법 트리(타입 포함, 자리 정보 제외)와 옮겨진 JS가 같습니다. 스케치의 글자 하나를 바꿔 보면 이 견주기가 달라지는 것도 확인했습니다.
- 프로덕션 빌드의 `.next/static` JS · CSS 14개가 바이트까지 같습니다. 서버 쪽 JS는 45개 가운데 44개가 같고, 다른 하나는 빌드 id가 적힌 목록 파일입니다.
- `npm run check` 통과(테스트 544개에 주석 검사 3개).

2단계 (`d64c04c`부터)

- 주석 묶음마다 한 일(작업자가 센 값, 합 1,373): 할 일 없음 745, 이름 340, 상수 50, 테스트 제목 76, 타입 29, 함수 1, 자리를 못 찾은 것 132(그 가운데 39는 CSS).
- 값 견주기: 파일마다 문자열, 숫자, 템플릿, JSX 글자를 `bf36b6f`와 견줬습니다. 테스트와 셰이더 문자열을 빼면 새로 생긴 값은 `circuit/assemble.ts`의 `true` 하나(`showPower(true)`)이고, 나머지 차이는 겹쳐 적혀 있던 값을 상수 하나로 모은 것입니다.
- `lib/callouts.ts`는 상수와 함수 이름이 많이 바뀌어서, 옛 코드와 새 코드에 무작위 장면 3,000개를 넣고 6,000번 견줬습니다. 다른 결과가 없습니다.
- 생성 스크립트 둘(`extract-board`, `sync-sketches 1`)을 다시 돌려도 산출물이 그대로입니다. 스케치 시간 검사(`verify-sketch-timing`)는 `4 passed`입니다.
- 프로덕션 번들에서 애니메이션을 다시 시작하는 배치 읽기(`offsetWidth`)가 이름 있는 함수로 옮긴 뒤에도 남아 있습니다.
- `npm run check` 통과(테스트 552개).
- 브라우저(헤드리스 Chromium): `verify-arduino-lab`의 여정 넷, 확인 76개가 걷어낸 직후와 이름을 옮긴 뒤에 모두 통과합니다. 스크린샷은 아래 "스크린샷 견주기"에 있습니다.

보지 않은 것

- WebKit과 Firefox, 실제 브라우저 창, 손가락 입력. 여정에 없는 길: ⌘을 누른 채 시점 옮기기, 터치로 친 뒤 스페이스, Safari에서 목록을 닫은 뒤의 초점, 코드의 값 단추를 다시 눌렀을 때의 깜빡임.

### 스크린샷 견주기

스크린샷은 실행마다 조금씩 달라서 기준으로 쓰지 못했습니다. 달라지는 까닭이 코드인지는 따로 쟀습니다.

- 여정 넷이 남기는 11장을 `bf36b6f`의 실행 하나와 최종 코드의 실행 둘 사이에서 픽셀로 견줬습니다. 한 장(`progress/2-not-found`)만 세 실행에서 같고, 열 장은 같은 코드의 두 실행 사이에서도 다릅니다.
- `bf36b6f`와 최종 코드를 서버 둘로 함께 띄우고 여정 둘(`closed-circuit`, `part-values`)을 번갈아 세 번씩 돌렸습니다. 아래는 눈에 보일 만큼 다른 픽셀(채널 값이 32 넘게 다른 픽셀)의 수입니다. 화면은 1440×900입니다.

| 스크린샷 | 같은 코드끼리 (3쌍씩) | 두 코드 사이 (9쌍) |
|---|---|---|
| `closed-circuit/1-power-off` | 0~362 | 0~363 |
| `closed-circuit/2-power-on` | 205~1,115 | 0~1,386 |
| `closed-circuit/3-gnd-unplugged` | 0~477 | 0~477 |
| `closed-circuit/4-module-view` | 1,176~1,856 | 0~1,850 |
| `part-values/1-value-500` | 0~10,773 | 0~10,776 |
| `part-values/2-blue-led-lit` | 0~132 | 0~132 |

- 여섯 장 모두 두 코드 사이에 다른 픽셀이 0인 쌍이 있습니다. `1-power-off`는 모든 픽셀이 같은 쌍이 있습니다. 같은 코드끼리의 차이도 같은 크기입니다. `2-power-on`만 두 코드 사이의 가장 큰 값(1,386)이 같은 코드끼리의 가장 큰 값(1,115)을 넘는데, 구슬이 흐르는 장면이고 견준 쌍이 9개와 3개로 달라서 생긴 차이로 봅니다(추정).
- 달라지는 곳은 흐르는 구슬과 켜진 LED(찍는 순간이 다름), 설명 카드의 글자 가장자리(카드가 픽셀보다 작게 어긋남), `1-value-500`의 보드 윤곽선입니다. 윤곽선은 여섯 실행이 두 모습으로 갈렸고 두 코드가 양쪽에 다 있습니다. 이 변경 전부터 있던 흔들림입니다.

## 주석이 틀렸던 곳

- `PAPER.grid`(`scene/stage.ts`)가 `globals.css`의 `--grid`와 같아야 한다고 적혀 있었지만 두 값은 다릅니다(`#d5c7a9`와 `rgba(150, 130, 96, 0.2)`). 셰이더가 한 번 더 섞기 때문입니다. `--paper`와 `--paper-edge`는 같고, 이제 테스트가 확인합니다.

## 이름으로 옮기지 못한 것

주석이 적던 까닭 가운데 이름, 타입, 테스트에 담지 못한 것입니다. 코드는 그대로이고 설명만 사라졌습니다. 걷어낸 글은 `git show bf36b6f -- <파일>`로 볼 수 있습니다.

바깥 제약(브라우저, React, Next.js, three.js, 도구)

- `app/lessons/layout.tsx`, `[id]/page.tsx`: 레이아웃이 수업을 옮겨도 남아서 3D 장면을 한 번만 만듭니다. 페이지는 `null`을 돌려줍니다(함수 이름 `LessonDrawnByLayout`까지만 말함).
- `app/not-found.tsx`: 모든 페이지에 실리므로 클라이언트 컴포넌트를 두지 않습니다. `app/layout.tsx`: `app/icon.svg` 파일은 타입 검사에 걸려서 아이콘이 data URL입니다.
- `components/Checklist.tsx`: `role="status"` 요소는 늘 떠 있어야 화면 낭독기가 바뀐 것을 알립니다.
- `components/Lab.tsx`: `e.repeat`을 무시합니다. 수업을 옮기거나 ⌘을 눌러 뗀 키가 되살아나지 않게 하려는 것입니다.
- `components/stage/StageOverlay.tsx`: 확대하는 effect가 `inspectedBox`를 의존성에서 일부러 뺍니다(effect의 이름 `zoomOnNewCardNotNewBox`까지만 말함).
- `lib/return-focus.ts`: 코드의 값 단추는 요소가 아니라 `key`와 `nth`로 기억합니다. 값이 바뀌면 React가 단추를 다시 그립니다.
- `lib/shortcuts.ts`: 초점이 없으면 키보드는 마지막에 누른 곳을 스크롤합니다. 배치는 스크롤 키일 때만 잽니다.
- `lib/store.ts`: 값을 읽는 컴포넌트만 다시 그리려고 있는 저장소입니다.
- `scene/parts.ts`: Neutral 톤 매핑에서 5mm LED의 몸 색과 발광의 합이 1을 넘으면 렌즈가 하얘집니다. `createLed`는 Node에서 돌지 않아 테스트를 달지 못했습니다.
- `circuit`: `hole()` · `slot()` · `socket()`은 월드 좌표(구멍과 소켓은 윗면)를 돌려줍니다. `Device.build`는 브라우저에서만 돕니다.
- `globals.css`: 줄어드는 비율(1000, 1000000)이 수업 정보 → 코드 → 실행 기록의 차례를 정하고 `.sketch { display: contents }`가 그것을 받칩니다. `.callout`은 `visibility`가 아니라 `opacity`로 감춥니다(초점을 막지 않으려고).
- `scripts/extract-board.mjs`: 좌표는 EAGLE 그대로 mm이고 원점은 왼쪽 아래, y는 위쪽입니다. `scripts/sync-sketches.mjs`의 `SAMPLE` 정규식은 원본 저장소의 `scripts/check-content.mjs`와 같은 모양이어야 합니다.
- `verify-arduino-lab/scripts/lab.mjs`: headless shell은 WebGL 장면을 그리지 못할 수 있어 `executablePath`를 직접 줍니다.

이 코드 안의 약속

- `Rig.wires`, `wireAnchors`, `wirePaths`, `signals()`와 `StageOverlay`의 `colors`는 같은 차례의 나란한 배열입니다.
- `CalloutLayer`가 `data-rest-x`, `data-rest-y`, `data-cards-placed`를 쓰고 `SignalLayer`가 읽습니다.
- `Stage.frame()`의 차례: 카메라 행렬 → 프레임 리스너 → `pointer.refresh()`. 바뀌면 점과 커서가 한 프레임 늦습니다.
- `SignalLayer`의 `arrange`: `chosenSpots.fill(null)`은 `placeTags` 뒤에 와야 합니다.
- `BUILT_IN_CREATE_BOARD`의 패키지마다 `createBoard()`에 가지가 있어야 합니다.
- `lessons.test.ts`의 `sourceDay()`와 `scripts/sync-sketches.mjs`의 정규식은 같아야 합니다.
- `savedLayout` · `savedLabels` · `savedFlow`는 날것이라 `layoutOf` · `labelsOf` · `flowOf`로 읽습니다.
- `RuntimeHooks`는 `createRuntime` 뒤에 채워질 수 있어서 부를 때 읽습니다.
- 수업을 선언하는 필드 가운데 `README.md`가 설명하지 않는 것: `PartInfo.noDot` · `areas`, `PartArea`, `Rig.wireAnchors` · `wires` · `wirePaths` · `setFlow`, `SimIO.log` · `highlight` · `pin`, `WireInfo`, `Wiring`, `ChoiceOption.color` · `note`, `Unit.day`.

전부터 있던 것

- `userData.noOutline`은 적기만 하고 읽는 곳이 없습니다(`scene/parts.ts`, `scene/modules.ts`). 이 변경에서는 건드리지 않았습니다.
