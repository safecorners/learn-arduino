# Design

## Context

- 회로는 수업마다 `circuit: { 이름: 장치 선언 }`으로 적고, 장치는 보기마다 `footprint(view)`로 자기 자리를 냅니다: 보드로 가는 선(`leads`: 장치 안의 이름, 보드 쪽 연결점 `net`, 닿는 곳의 이름 `to`, 브레드보드 구멍 `hole`, 레일에서 시작하면 `from`)과 낱개 부품의 다리(`legs`: 부품 이름 `part`, 다리가 들어가는 구멍).
- `planWiring()`이 선언에서 점퍼선을 정하고, `checkBreadboard()`(`src/circuit/netlist.ts`)가 브레드보드의 안쪽 연결(세로 줄, 전원 레일)로 이어진 구멍의 묶음을 만들어 회로가 올바른지 검사합니다.
- 모듈 보기에서는 `legs`가 비어 있고 선이 모듈의 단자에 꽂힙니다. 서보와 건전지 팩은 두 보기 모두 단자에 꽂힙니다(`standalone`).
- 부품 카드의 이름은 `Footprint.card.name`입니다.
- 조작 카드의 자리와 장면이 비켜 서는 일은 `StageOverlay`가 합니다.

## Goals / Non-Goals

**Goals:**
- 회로도의 내용은 순수 함수 하나(`schematicOf()`)가 회로 선언에서 만듭니다. 수업 파일에 회로도를 따로 적지 않습니다.
- 배치는 정해진 규칙으로만 합니다. 어떤 회로가 와도 선이 겹치거나 엇갈리지 않습니다.
- 그림(SVG)과 글 목록이 같은 모델에서 나옵니다.

**Non-Goals:**
- 임의의 회로망을 보기 좋게 놓는 일반 배치 알고리즘.
- 회로 해석.

## Decisions

### 1. 모델

`src/circuit/schematic.ts`:

```ts
type End =
  | { type: 'pin'; pin: string }                    // 보드의 신호 핀 (D11, A0)
  | { type: 'power'; net: '5V' | 'GND' | 'BAT' };   // 전원 기호
interface Sym { kind: SymbolKind; label: string }   // 낱개 부품 하나
interface Branch { parts: Sym[]; end: End }          // 한 점에서 뻗는 길
interface Row {                                      // 보드 쪽 끝에서 시작하는 한 줄
  start: End;
  terminal?: string;                                 // 상자의 단자 이름 (상자일 때)
  branches: Branch[];                                // 낱개 부품의 길. 하나면 한 줄, 둘 이상이면 갈라짐
}
interface Group {                                    // 부품 카드 하나에 해당
  part: string; name: string;
  shape: 'box' | 'symbols';
  rows: Row[];
}
interface Schematic { pins: string[]; groups: Group[] }
function schematicOf(circuit: Circuit, view: CircuitView): Schematic
function describe(schematic: Schematic): string[]    // 글 목록
```

### 2. 만드는 방법

장치마다(부품 카드가 있는 단위마다) 그 보기의 `footprint`로 정합니다.

- **상자**(`legs`가 없거나, 다리가 셋 이상인 부품 하나로 된 장치: 모듈, 서보, 건전지 팩, 브레드보드에 꽂은 초음파 센서, 가변저항): 선(`lead`)마다 줄 하나. `start`는 그 선의 보드 쪽 끝, `terminal`은 `lead.to`에서 부품 이름을 뺀 단자 이름입니다.
- **기호**(다리가 둘인 낱개 부품으로 된 장치: LED와 저항, 광센서와 저항, 버튼과 풀다운 저항, 낱개 부저): 구멍의 묶음으로 길을 찾습니다.
  1. `netlist.ts`의 이어진 구멍 묶음을 밖에서 쓸 수 있게 `netsOf(footprints)`로 내놓습니다(`checkBreadboard()`가 이미 하는 계산).
  2. 선이 꽂힌 묶음은 "이름 있는 묶음"(신호 핀 또는 전원)입니다.
  3. 신호 핀의 묶음에서 시작해, 그 묶음에 다리가 닿은 부품을 지나 다음 묶음으로 갑니다. 이름 없는 묶음에 부품이 둘만 닿아 있으면 계속 가고, 이름 있는 묶음에 닿으면 끝납니다. 시작 묶음에 닿은 부품마다 `Branch` 하나가 됩니다.
  4. 신호 핀 없이 전원에서 전원으로 가는 길은 5V에서 시작하는 줄로 그립니다.
  5. 쓰지 않는 다리(`Leg.spare`)는 무시합니다.
- 전원 레일을 나눠 쓰는 선(`from`)은 레일의 뜻(5V, GND, 건전지 +)으로 바꿔 전원 기호가 됩니다. 레일까지 가는 선 자체는 회로도에 그리지 않습니다(같은 5V이므로).
- `pins`는 줄의 순서대로 모은 신호 핀입니다. 그래서 UNO의 단자와 줄이 같은 높이에 놓여 선이 엇갈리지 않습니다.

기호의 종류는 `Leg`에 `symbol?: 'resistor' | 'led' | 'photocell' | 'switch' | 'buzzer'`를 더해 장치가 적습니다. 적지 않은 다리 둘짜리 부품은 이름이 적힌 작은 상자로 그립니다(새 부품이 와도 회로도가 깨지지 않음).

대안: 장치마다 회로도 조각을 손으로 적는 방식. 구멍과 따로 놀아 틀릴 수 있어서 택하지 않았습니다. 구멍에서 찾으면 `checkBreadboard()`가 지키는 회로와 늘 같습니다.

### 3. 그리기

`Schematic.tsx`가 모델을 SVG로 그립니다. 배치는 격자입니다.

- 줄 높이 28px. 왼쪽 열은 UNO 상자(신호 핀 단자가 줄마다 하나), 가운데는 선과 기호, 오른쪽은 상자나 전원 기호.
- 한 줄짜리 길: `핀 ─ 기호 ─ 기호 ─ 전원 기호`. 갈라지는 길: 핀에서 나온 선이 점(●)에서 위아래 줄로 갈라집니다.
- 상자: 그 장치의 줄을 모두 감싸는 둥근 네모와 이름, 왼쪽 가장자리에 단자 이름. 전원 단자는 UNO까지 잇지 않고 짧은 선 끝에 전원 기호를 답니다.
- 전원 기호: 5V는 위를 가리키는 세모와 "5V", GND는 줄 세 개(⏚)와 "GND", 건전지는 긴 줄 · 짧은 줄과 "6V".
- 색은 종이 톤의 먹색 선 하나만 쓰고, 신호선에만 그 점퍼선의 색으로 얇은 띠를 곁들입니다(색이 없어도 읽힘).
- 폭은 판의 폭(조작 카드와 같음)에 맞추고 `viewBox`로 줄입니다. 줄이 많으면 판 안에서 세로로 스크롤됩니다.
- 부품(`Group`)마다 `<g tabIndex={0} role="group" aria-label={name}>`로 묶어 올리기와 초점에서 `stage.markPart(part)`를 부릅니다.
- SVG에는 `role="img"`와 요약 `aria-label`을 주고, 바로 뒤에 `describe()`의 글 목록을 화면에는 보이지 않게 둡니다.

### 4. 여닫기와 자리

- `savedSchematic = createPersistentStore<boolean>('schematic', false)` → `arduino-lab:schematic`.
- `StageOverlay`의 왼쪽 위 자리에 `selected`(조작 카드)와 회로도 가운데 하나만 그립니다. 부품을 고르면 `savedSchematic.set(false)`, 회로도를 열면 고른 것을 풉니다.
- 장면이 비켜 서는 계산은 조작 카드와 같은 길을 씁니다(판의 크기를 재서 `setInset()`).
- `Esc`: 회로도가 떠 있으면 닫습니다(조작 카드의 `Esc`와 같은 자리에서 처리).
- `SchematicToggle`은 `FlowToggle` 뒤에 두고 `hasWires`일 때만 그립니다. `shortcutOf()`에 `{ type: 'schematic' }`을 더합니다(`⌘C`는 조합 키라 듣지 않음).

### 5. 다른 변경과의 순서

`workbench-layout`의 "3D 화면 위에 떠 있는 것의 자리"는 `add-signal-display`의 내용을 담은 채 고쳤습니다. **`add-signal-display`를 먼저 보관**합니다.

## Risks / Trade-offs

- [새 장치나 낯선 회로에서 길 찾기가 실패함(이름 없는 묶음에 부품이 셋 이상)] → 그 묶음을 갈라지는 점으로 그리고 거기서 다시 길을 찾습니다. 그래도 그릴 수 없으면 그 장치를 상자로 그립니다(틀린 회로도보다 덜 자세한 회로도). 테스트가 모든 수업의 모든 보기에서 `schematicOf()`가 예외 없이 돌고 보드 핀이 점퍼선과 같은지 확인합니다.
- [줄이 많은 수업(자동문)에서 판이 길어짐] → 판 안에서 스크롤합니다. 줄 높이를 24px까지 줄일 수 있습니다.
- [회로도와 조작 카드를 함께 볼 수 없음] → 회로도의 부품에 올리면 3D에 표시가 생겨 짝을 알 수 있습니다. 함께 보는 안은 "확정할 것"의 다른 안으로 남겼습니다.
- [모듈 보기의 회로도가 상자뿐이라 단순함] → 모듈 보기는 실제로 그렇게 잇는 것이고, 기호가 있는 회로도는 브레드보드 보기에서 봅니다. 판에 "브레드보드 보기로 바꾸면 낱개 부품의 기호가 보여요"를 한 줄 적습니다(보기를 둘 지원하는 수업만).
