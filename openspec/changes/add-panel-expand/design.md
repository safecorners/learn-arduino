# Design

## Context

- `.panel`은 스크롤되는 세로 줄 하나입니다(`globals.css`): `LessonInfo` → `MeasureLog` → 스케치 영역(머리와 단추, "스케치 값", `.code`, `.serial`). `.code`는 내용만큼 높고 `.serial-lines`는 `height: 150px`입니다.
- 폭 1100px 미만에서는 `.app`의 높이가 `auto`이고 패널이 3D 화면 아래로 내려가 페이지 전체가 스크롤됩니다.
- `Workbench`는 수업마다 새로 만들어집니다(`key={lesson.id}`). 그래서 `Workbench`의 상태는 수업을 옮기면 사라집니다.
- 접은 상태(수업 목록, 수업 패널)는 `src/lib/layout.ts`와 `arduino-lab:layout`에 있습니다.
- 실행하면 `toggleRun()`이 코드가 보이게 패널을 내립니다.

## Goals / Non-Goals

**Goals:**
- 펼치기는 CSS만으로 배치를 바꿉니다. 컴포넌트를 다시 만들지 않아서 코드 창의 스크롤 자리, 시리얼 줄, 탭의 선택이 그대로입니다.
- 높이 계산은 DOM 없이 테스트합니다.

**Non-Goals:**
- 패널의 내용을 고르는 설정 화면.
- 펼친 상태의 저장.

## Decisions

### 1. 펼친 상태는 `Workbench`의 상태 하나

`expanded: null | 'sketch' | 'info'`를 `Workbench`에 둡니다. 값이 하나라 둘을 함께 켤 수 없습니다. 수업을 옮기면 `Workbench`가 새로 만들어지므로 저절로 풀립니다. `.panel`에 `data-expanded`를 붙이고 CSS가 나머지를 합니다.

```css
@media (min-width: 1101px) {
  .panel[data-expanded='sketch'] { overflow: hidden; }
  .panel[data-expanded='sketch'] > :not(.sketch) { display: none; }
  .panel[data-expanded='sketch'] .sketch { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .panel[data-expanded='sketch'] .code { flex: 1; min-height: 120px; overflow: auto; }
  .panel[data-expanded='info'] > :not(.lesson-info) { display: none; }
}
```

- 미디어 쿼리 안에만 두어서, 펼친 채 창을 좁히면 배치가 저절로 돌아옵니다. 단추도 같은 조건에서만 보입니다.
- 숨긴 영역은 `display: none`이라 탭 순서와 읽기 도구에서도 빠집니다.
- "스케치 값"이 길어 코드 창이 120px보다 작아질 때는 패널이 다시 스크롤됩니다(`overflow: auto`로 되돌림). 실제 클래스 이름은 구현할 때 `globals.css`에 맞춥니다.

대안: 펼친 내용을 3D 화면 위에 띄우는 방식. 코드와 3D 장면을 함께 보는 것이 이 앱의 중심이라 택하지 않았습니다.

### 2. 단추

- 스케치 머리(복사, 실행 옆): `#expand-sketch`, `aria-pressed`, 글자는 "펼치기" / "접기".
- 탭 줄의 오른쪽 끝: `#expand-info`, 같은 모양.
- 스케치가 없는 수업은 둘 다 그리지 않습니다.

### 3. 실행하면 수업 정보 펼치기를 푼다

`toggleRun()`이 실행을 시작할 때 `expanded === 'info'`이면 `null`로 바꿉니다. 스케치를 펼친 상태는 그대로 둡니다. 실행 줄을 코드 창 안에서 따라가는 지금의 스크롤(`scrollIntoView`)이 코드 창이 스스로 스크롤될 때도 맞는지 확인하고, 패널이 아니라 가장 가까운 스크롤 영역을 기준으로 움직이게 합니다.

### 4. 시리얼 모니터의 높이

- `src/lib/layout.ts`에 `SERIAL_HEIGHT = { min: 80, max: 480, base: 150, step: 16 }`과 `clampSerialHeight()`를 두고, 저장하는 배치 값에 `serialHeight`를 더합니다. 저장된 값이 없거나 숫자가 아니면 기본 높이입니다(예전에 저장한 `arduino-lab:layout`도 그대로 읽힘).
- 손잡이는 `.serial` 맨 위의 `div`입니다: `role="separator"`, `aria-orientation="horizontal"`, `aria-label="시리얼 모니터 높이"`, `aria-valuenow` · `aria-valuemin` · `aria-valuemax`, `tabIndex={0}`.
- 끌기는 포인터 이벤트로 합니다(`setPointerCapture`). 끄는 동안에는 CSS 변수 `--serial-height`만 바꾸고, 놓을 때 저장합니다(끄는 내내 localStorage에 쓰지 않음). 손잡이에는 `touch-action: none`을 줍니다.
- 키보드: `↑` 높이기, `↓` 낮추기, `Home` 가장 낮게, `End` 가장 높게. 두 번 누르기와 `Enter`는 기본 높이.
- 높이는 `.serial-lines`의 `height: var(--serial-height, 150px)`로 들어갑니다.

### 5. 단축키와의 관계

`add-keyboard-shortcuts`의 `shortcutOf()`가 "그 키를 스스로 쓰는 조절기"로 보는 목록에 `[role="separator"]`를 더합니다. 손잡이에 초점이 있을 때 방향키와 `Home`이 시점을 움직이지 않습니다.

## Risks / Trade-offs

- [스케치를 펼쳤을 때 시리얼 모니터를 크게 해 두면 코드 창이 너무 작아짐] → 코드 창의 최소 높이(120px)를 지키고 그보다 모자라면 패널이 스크롤됩니다.
- [펼친 상태에서 코드의 값 단추를 누르면 "스케치 값"으로 초점이 가는데, 수업 정보를 펼친 상태에서는 스케치가 숨어 있음] → 수업 정보를 펼친 동안에는 코드가 보이지 않으므로 값 단추도 누를 수 없습니다. 조작 카드의 조절기는 그대로 듣습니다.
- [패널을 접어 둔 상태(`접는 수업 패널`)와의 조합] → 펼친 상태는 패널을 접었다 펴도 남습니다. 서로 건드리지 않습니다.
