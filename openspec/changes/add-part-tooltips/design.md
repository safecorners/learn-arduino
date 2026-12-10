# Design

## Context

- `Pointer`(`src/scene/pointer.ts`)는 마우스가 움직일 때 끌 수 있는 물체와 누를 수 있는 부품(`Selectable`)을 찾습니다. 끌 수 있는 물체에는 3D 이름표를 띄우고, 누를 수 있는 부품에는 커서만 바꿉니다. 5px 안에서 떼면 `onSelect(id | null)`입니다.
- 누를 수 있는 부품은 `StageOverlay`가 수업의 부품 목록(`PartInfo`)에서 만듭니다. 보드의 부분은 `PartInfo.onBoard`(기판 부품의 이름들)를 `board.bounds()`로 감싼 것입니다.
- 보드(`src/scene/board.ts`)는 `uno-layout.json`의 부품 49개를 이름으로 추적합니다(`bodies`). 밖으로는 `bounds(names)`만 내줍니다.
- 보드의 큰 부분 여덟의 글은 `src/lessons/board-parts.ts`의 `BOARD_PARTS`에 있습니다. 회로 수업에서는 보드 전체가 "UNO 보드" 부품 하나입니다.
- 점퍼선은 `mountCircuit()`이 만들고 누를 수 없습니다. 선의 정보(핀, 닿는 곳, 색 이름, 하는 일)는 `PlannedWire`에 있습니다.
- 조작 카드(`Inspector`)는 부품의 이름, 설명, 값, 이어진 선, 단추를 그립니다.

## Goals / Non-Goals

**Goals:**
- 이름표의 글은 한곳(`tipOf()`)에서 나옵니다. 화면 코드는 부품의 종류를 따지지 않습니다.
- 작은 부품을 더해도 수업 파일은 바뀌지 않습니다. 보드가 스스로 내줍니다.
- 마우스가 움직일 때의 일이 프레임 하나에 한 번을 넘지 않습니다.

**Non-Goals:**
- 부품 도감 화면.
- 모듈 안의 작은 부품.

## Decisions

### 1. 올린 부품 알리기

`Pointer`에 `onHover(id | null, point)`를 더합니다. 지금 커서를 정하려고 이미 하는 찾기의 결과를 그대로 알립니다(찾기는 `requestAnimationFrame`에 한 번으로 묶음). 끌 수 있는 물체나 누를 수 있는 부품(버튼)에 올렸을 때는 3D 이름표가 이미 있으므로 `onHover(null)`입니다. 끌기나 시점 돌리기가 시작되면 `onHover(null)`을 보냅니다. `pointerType`이 `touch`면 알리지 않습니다.

### 2. 누를 수 있는 것의 층

`Selectable`에 `rank`를 더합니다. 겹쳐 있을 때 높은 것이 이깁니다.

| rank | 대상 | id |
|---|---|---|
| 3 | 수업의 부품 가운데 보드 밖의 것(모듈, 브레드보드, LED …), 그리고 그 수업에서 카드가 있는 보드의 부분 | 부품 id |
| 2 | 보드 위의 작은 부품과 (회로 수업에서) 보드의 큰 부분 | `board:<기판 이름>` |
| 2 | 점퍼선 | `wire:<단자>` |
| 1 | 보드 전체("UNO 보드") | `board` |

같은 rank에서는 지금처럼 카메라에 가까운 것이 이깁니다. 보드는 `parts(): { name, object }[]`를 내주고, 점퍼선은 `mountCircuit()`이 `wires: { lead, object }[]`로 내줍니다. 점퍼선은 가늘어서 찾을 때 곡선 둘레 3px쯤의 여유를 둡니다(`Line.threshold`가 아니라 화면 거리로 한 번 더 봄).

### 3. 작은 부품의 글

`src/lessons/board-parts.ts`에 더합니다.

```ts
interface SmallPart { kind: string; name: string; icon: string; about: string; detail: string; }
const BOARD_SMALL: SmallPart[]          // 종류마다 하나
function smallPartOf(layoutName: string): SmallPart | PartInfo | null
```

- 기판 이름 → 종류는 규칙으로 정합니다(`C1`~`C11` 세라믹 커패시터, `PC1` · `PC2` 전해 커패시터, `Y1` 수정 발진자, `Y2` 세라믹 공진자, `U1` 5V 전압 조정기, `U2` 3.3V 전압 조정기, `U3` USB 통신 칩, `U5` 비교기, `D1`~`D3` 다이오드, `F1` 되돌아오는 퓨즈, `T1` 트랜지스터, `Z1` · `Z2` 배리스터, `L1` · `L2` 페라이트 비드, `R1` · `R2` 저항, `RN1`~`RN4` 저항 묶음, `ICSP` · `ICSP1` ICSP 헤더, `JP2` 핀 헤더, `ON` 전원 LED, `TX` · `RX` 통신 LED).
- `BOARD_PARTS`의 `onBoard`에 들어 있는 이름(USB 포트, 전원 잭, 마이크로컨트롤러, 핀 헤더, L LED, 리셋 버튼)은 그 `PartInfo`를 돌려줍니다.
- 테스트가 `uno-layout.json`의 부품 49개 모두에 글이 있는지 확인합니다. 글은 직접 쓰고(다른 앱의 글을 옮기지 않음), 부품 도감이 같은 표를 씁니다.

### 4. 이름표

`src/lib/tips.ts`의 `tipOf(id, { parts, wires })`가 `{ name, about }`을 돌려줍니다: 부품 id는 `PartInfo`, `board:<이름>`은 `smallPartOf()`, `wire:<단자>`는 `"<색 이름> 점퍼선"`과 `"<핀> → <닿는 곳>"`.

`Tooltip`(`src/components/stage/Tooltip.tsx`)은 3D 화면 위의 DOM 하나입니다. 자리는 `placeTip(point, size, bounds)`(순수 함수: 오른쪽 아래 14px, 넘치면 뒤집음)로 정하고 `transform`으로 옮깁니다. 0.15초 뒤에 나타나고, 한 번 나타난 뒤에는 다른 부품으로 옮겨 가도 기다리지 않습니다. `aria-hidden`입니다(같은 글이 카드와 목록에 있음). 조작 카드나 부품 카드 위에서는 `pointermove`가 캔버스에 오지 않으므로 저절로 뜨지 않습니다.

### 5. 설명 카드

`Inspector`에 `kind: 'info'` 모양을 더합니다. `StageOverlay`의 고른 것(`selected`)이 `board:<이름>`이나 `wire:<단자>`일 때 씁니다.

- 내용: 아이콘과 이름, `about`, `detail`, "여기로 확대"(`stage.focus(그 몸체의 Box3)`), 부모로 가는 단추("UNO 보드"). 점퍼선은 "핀 ━ 닿는 곳" 한 줄과 `note`, 그리고 `stage.markPin()`.
- 둘레 표시는 `stage.markPart()`에 그 몸체 하나의 상자를 넘깁니다.
- 장면이 비켜 서는 것, Esc, 초점의 이동은 조작 카드와 같은 길을 씁니다.

### 6. 보드 카드의 목록

"UNO 보드" 조작 카드의 아래쪽에 접을 수 있는 목록(`<details>`, 처음에는 접힘)을 둡니다: 종류마다 단추 하나, `"세라믹 커패시터 ×11"`. 누르면 그 종류의 첫 부품으로 설명 카드를 엽니다. 설명 카드에서 "UNO 보드"로 돌아오면 목록을 편 채 그 단추에 초점을 둡니다. 보드만 보는 수업(`board`, `meet`)에는 "UNO 보드" 카드가 없으므로, 카드 표시 단추 옆이 아니라 마이크로컨트롤러 카드 같은 보드 부분의 조작 카드에 같은 목록을 둡니다.

## Risks / Trade-offs

- [작은 부품이 너무 작아 누르기 어려움(0603 커패시터는 1.6mm)] → 처음 시점에서는 화면에서 10px이 안 됩니다. 찾을 때 화면 거리 6px의 여유를 주고, 목록으로도 열 수 있게 합니다.
- [보드를 누르면 "UNO 보드" 카드가 뜨던 자리에서 작은 부품의 카드가 뜸] → 기판의 빈 곳과 부품 카드, 점으로는 지금처럼 "UNO 보드"가 열립니다. `circuit` 수업처럼 보드 카드에 값이 있는 수업에서 헷갈리지 않는지 브라우저에서 봅니다.
- [이름표가 부품 카드와 같은 글을 되풀이함] → 카드 표시가 "부품"일 때도 띄우되, 0.15초의 기다림으로 지나가는 마우스에는 뜨지 않게 합니다.
- [찾을 것이 늘어 마우스를 움직일 때 느려짐(부품 49개 + 선 10가닥)] → 프레임에 한 번만 찾고, 보드는 먼저 보드 전체의 상자에 맞았을 때만 안의 부품을 봅니다.
- [글 스물몇 개의 정확성] → Arduino UNO R3의 공개 회로도에 맞춰 쓰고, 테스트로 빠진 부품이 없는지만 확인합니다. 내용은 검토에서 봅니다.
