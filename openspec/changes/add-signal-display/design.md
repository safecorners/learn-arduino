# Design

## Context

- 점퍼선은 `planWiring()`(`src/circuit/plan.ts`)이 정합니다: 선마다 보드 핀(`pin`), 장치의 단자(`lead`, 예: `lamp.gnd`), 색, 닿는 부품(`part`). 전원 레일에서 시작하는 선은 `from`이 있습니다.
- 3D 전선은 `createWire()`(`src/scene/parts.ts`)가 만들고, 선의 곡선이 `userData.curve`에 있습니다. `mountCircuit()`은 배선 카드의 점을 위해 선마다 자리(`wireAnchors`)를 갖고 있습니다.
- 핀의 지금 상태는 `PinStates`(핀 이름 → `{ level, mode }`)에 모이고, 오른쪽 위의 핀 표시가 `describePin()`으로 글을 만듭니다(`HIGH`, `PWM 100 · 39%`, `90° · 1.47 ms`, `2.50 V`).
- 장치는 `tick(dt)`(실행 중)로 움직이고, `src/circuit`과 `src/scene`은 React를 쓰지 않습니다.
- 3D 위의 DOM은 `CalloutLayer`가 `stage.toScreen()`으로 매 프레임 자리를 잡습니다.
- 도구 막대의 켜고 끄는 단추의 본보기는 `SoundToggle`과 `savedSound`입니다.

## Goals / Non-Goals

**Goals:**
- "이 선에 지금 무엇이 흐르는가"를 순수 함수 하나가 정하고, 흐르는 표시와 꼬리표가 같은 답을 씁니다.
- 새 수업은 회로만 선언하면 표시가 따라옵니다. 수업 파일에 손댈 것이 없습니다.
- 꺼져 있을 때의 비용이 0에 가깝습니다(표시를 만들지 않거나 감춤).

**Non-Goals:**
- 회로 해석(전압과 전류 계산). 핀의 상태와 선언에서 알 수 있는 것만 보여 줍니다.
- 브레드보드 속과 부품 속의 길.

## Decisions

### 1. 선의 신호: `signalsOf()`

새 `src/circuit/signals.ts`:

```ts
interface WireSignal {
  text: string;            // 꼬리표
  flow: number;            // 0(흐르지 않음) ~ 1
  toBoard: boolean;        // 표시가 움직이는 방향: 부품 → 보드
  tone: 'power' | 'ground' | 'on' | 'off' | 'value';
}
function signalsOf(wires: PlannedWire[], pins: PinStates, extra: Record<string, Partial<WireSignal>>): WireSignal[]
```

- 전원(`5V`, 건전지 +): `5 V` / `6 V`, `flow` 1, 보드(전원)에서 부품으로.
- 신호선: 그 핀의 `PinState`로 정합니다. 디지털은 `HIGH`/`LOW`와 `flow` 0 또는 1, PWM은 `PWM <값>`과 `flow = level`, 서보는 `<각도>°`와 `flow` 1, 아날로그는 `<전압> V`와 `flow = level > 0 ? 1 : 0`. 핀 상태가 아직 없으면 꼬리표 없이 `flow` 0.
- 방향: 선언의 `Lead`에 `dir?: 'in' | 'out'`을 더합니다(`in`은 부품이 보드로 보내는 선: 센서의 AO, 버튼의 신호, Echo). 기본은 `out`.
- GND: `GND`, 부품에서 보드로. `flow`는 같은 부품(`part`)의 다른 선 가운데 가장 큰 `flow`.
- `extra`: 장치가 스스로 알려 주는 신호(`Built.signals?.()`, 단자 id → 일부 값). 초음파 센서가 Trig `펄스 10 µs`, Echo `메아리 1.75 ms` / `응답 없음`을 줍니다.

글은 `describePin()`의 앞부분과 같은 말을 쓰도록 `src/lib/pin-state.ts`에 `shortPin()`을 더해 함께 씁니다.

### 2. 흐르는 표시: `createFlow()`

새 `src/scene/flow.ts`가 곡선 하나를 받아 작은 구슬 여러 개(`InstancedMesh`)를 곡선 위에 일정한 간격으로 놓고 `tick(dt)`마다 밀어 줍니다.

- `set({ flow, toBoard })`: `flow`가 0이면 감추고, 0보다 크면 불투명도를 `0.35 + 0.65 × flow`로 둡니다. 방향은 곡선의 매개변수를 거꾸로 읽어 바꿉니다.
- 구슬은 전선보다 조금 굵고 밝은 색(선의 색을 밝힌 것)이라 어두운 선 위에서도 보입니다. 그림자를 만들지 않습니다.
- `mountCircuit()`이 선마다 하나씩 만들고, 장면의 `tick`에서 `signalsOf()`의 결과를 `set()`에 넘깁니다. 전류 흐름이 꺼져 있거나 동작 줄이기가 켜져 있으면 만들지 않습니다(켜면 그때 만듦).

대안: 전선의 재질에 움직이는 줄무늬 텍스처를 입히는 방식. 전선이 튜브 하나라 텍스처 좌표를 새로 짜야 하고 색 대비를 맞추기 어려워서 택하지 않았습니다.

### 3. 꼬리표와 측정값: `SignalLayer`

`CalloutLayer`와 같은 방식의 DOM 층을 하나 더합니다(`src/components/stage/SignalLayer.tsx`).

- 회로의 `Rig`가 `signals(): { id, at: Vector3, text, tone }[]`을 냅니다. 선의 꼬리표는 곡선의 40% 지점(배선 카드의 점은 다른 자리), 측정값은 장치가 준 자리(센서와 장애물의 가운데, 자 위쪽)입니다.
- 층은 `stage.onFrame()`에서 자리만 옮기고(`transform`), 글은 바뀔 때만 DOM에 씁니다.
- `pointer-events: none`, `aria-hidden`(같은 정보가 핀 표시와 시리얼 모니터에 있음). z-index는 카드 층보다 아래입니다.
- 3D 화면 밖으로 나간 꼬리표와 카메라 뒤의 것은 감춥니다.
- 색: 바탕은 종이색, 테두리는 선의 색, 글자는 먹색. `HIGH`와 `LOW`는 글자 굵기와 테두리로도 구분합니다(색만으로 구분하지 않음).

### 4. 측정값

장치가 `Built.readout?.(): { at: Vector3; text: string } | null`을 냅니다. 초음파 센서는 마지막 `ping()`의 왕복 시간으로 스케치와 같은 식(`duration × 0.034 / 2`, 소수 첫째 자리)을 계산해 `29.7 cm`를 만들고, 응답이 없었으면 `응답 없음`입니다. 아직 한 번도 재지 않았으면 `null`입니다. 측정값은 전류 흐름 단추와 상관없이 `signals()`에 들어갑니다.

### 5. 단추와 저장, 키

- `savedFlow = createPersistentStore<boolean>('flow', true)` → `arduino-lab:flow`.
- `FlowToggle`은 `SoundToggle`과 같은 모양(`aria-pressed`, `title="전류 흐름 (F)"`)이고 `hasWires`일 때만 그립니다.
- `shortcutOf()`에 `{ type: 'flow' }`를 더하고 `Lab`이 `hasWires`일 때만 받습니다.

### 6. 다른 변경과의 순서

`workbench-layout`의 "3D 화면 위에 떠 있는 것의 자리"는 `add-schematic-view`도 고칩니다(도구 막대에 "회로도"). 이 변경을 먼저 보관합니다. `keyboard-shortcuts`는 `add-keyboard-shortcuts`가 만든 capability입니다.

## Risks / Trade-offs

- [선이 많은 수업(자동문: 10가닥쯤)에서 꼬리표가 서로 겹침] → 꼬리표끼리 겹치면 선 위의 자리를 조금씩 옮기고(30%~60% 사이), 그래도 겹치면 뒤의 것을 반쯤 투명하게 합니다. 브라우저에서 선이 가장 많은 수업으로 확인합니다.
- [핀 상태가 빠르게 바뀌는 선(초음파의 Trig)의 꼬리표가 깜빡임] → 장치가 주는 글(`펄스 10 µs`)을 쓰고 `HIGH`/`LOW`를 번갈아 적지 않습니다.
- [`flow`는 회로 해석이 아니라 어림] → 스펙이 정한 경우(켜진 출력, 센서의 전원, 부품의 GND)만 약속하고, 안내 글에 "전류가 흐르는 길을 그림으로 보여 주는 것"이라고 적습니다.
- [구슬 수가 많아 느려짐] → 선 하나에 `InstancedMesh` 하나, 구슬은 선 길이에 비례해 6~14개. 꺼져 있을 때는 만들지 않습니다. 프레임 시간을 브라우저에서 재 봅니다.
