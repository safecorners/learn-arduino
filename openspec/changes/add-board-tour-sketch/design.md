# Design

## Context

- `board`(`src/lessons/start/board.ts`)는 `view: 'board'`인 장면 수업입니다. 보드의 부분 여섯에 설명 카드가 있고 `mount()`는 비어 있으며 스케치가 없습니다. 확인 항목은 `board-1`, `board-2` 두 개입니다.
- 끝냄은 `src/lib/progress.ts`의 `isComplete()`가 정합니다: `lesson.code`가 있으면 실행한 수업(`arduino-lab:done`)에 있을 때, 없으면 확인 항목(`arduino-lab:checks`)이 모두 체크됐을 때.
- 스케치가 있는 수업도 "확인" 탭에 확인 항목이 있지만 끝냄에는 쓰이지 않습니다.
- 보드만 쓰는 스케치 수업의 본보기는 1일차의 `meet`입니다(L LED를 깜빡임, L LED 카드 `board-led`).

## Goals / Non-Goals

**Goals:**
- 끝냄의 조건을 수업이 한 줄로 고릅니다. 다른 수업은 한 글자도 바뀌지 않습니다.
- 저장하는 값의 모양을 바꾸지 않습니다.

**Non-Goals:**
- 끝냄 조건을 화면에서 바꾸는 설정.
- 예전 기록의 옮기기.

## Decisions

### 1. `finish: 'run-and-checks'`

`LessonBase`에 `finish?: 'run-and-checks'`를 더합니다. `isComplete()`는 이 값이 있으면 "실행한 수업에 있음 **그리고** 확인 항목이 모두 체크됨"을 봅니다. 없으면 지금 규칙 그대로입니다. 두 저장소(`done`, `checks`)는 그대로 쓰므로 실행한 기록과 체크는 따로 남고, 체크를 풀었다 다시 해도 실행을 다시 할 필요가 없습니다.

`progress.ts`에 `remaining(lesson, state)`도 둡니다: `'run' | 'checks' | 'both' | null`. "확인" 탭의 안내가 이것을 씁니다.

대안: 실행을 확인 항목의 하나로 넣고 실행하면 저절로 체크되게 하는 방식. 확인 항목은 사람이 직접 체크하는 것이라는 규칙이 흐려져서 택하지 않았습니다.

### 2. 남은 일 안내

`Checklist`가 `finish`가 있는 수업에서만 목록 아래에 한 줄을 그립니다(`role="status"`).

- 실행이 남음: "스케치를 한 번 실행하면 이 수업이 끝나요."
- 확인이 남음: "확인 항목을 모두 체크하면 이 수업이 끝나요."
- 둘 다 남음: "스케치를 한 번 실행하고 확인 항목을 모두 체크하면 이 수업이 끝나요."
- 끝냄: 안내 없음.

### 3. 스케치와 동작

```cpp
// 시작하기: 보드의 L LED 켜기
// L LED는 보드에 붙어 있는 작은 LED예요. 13번 핀(LED_BUILTIN)에 이어져 있어요.

void setup() {
  // 13번 핀을 내보내는 핀으로 정해요.
  pinMode(LED_BUILTIN, OUTPUT);
  // HIGH를 내보내면 L LED가 켜져요.
  digitalWrite(LED_BUILTIN, HIGH);
}

void loop() {
  // 한 번 켜 두면 되니까 되풀이할 일이 없어요.
}
```

- 동작은 `meet`와 같은 길로 보드의 L LED를 켭니다(`createProgram`의 `setup`에서 `pinMode`, `digitalWrite` 두 줄을 차례로 강조). `loop`는 실행 줄을 `loop()`의 주석 줄에 두고 아무것도 하지 않습니다.
- 실험 값은 없습니다. 그래서 "스케치 값"도 나오지 않습니다.
- `Serial`이 없으므로 모니터는 "실행 기록"이고 `LED_BUILTIN(13) → HIGH` 한 줄이 남습니다.
- 멈추면 L LED가 꺼집니다(다른 수업과 같음).

### 4. L LED 카드

`BOARD_PARTS`의 `board-led`를 일곱 번째 부품으로 더합니다. 카드의 글은 `meet`가 쓰는 것을 그대로 씁니다. 카드가 늘어도 겹치지 않게 놓이는지 폭 1440px, 900px, 390px에서 확인합니다.

## Risks / Trade-offs

- [확인만으로 끝냈던 브라우저에서 ✓가 사라짐] → "확인" 탭의 안내가 실행하면 끝난다고 알려 줍니다. 진도가 1 줄어드는 것은 받아들입니다.
- [첫 수업의 일이 늘어남(둘러보기 + 실행 + 확인)] → 스케치는 두 줄이고 값이 없습니다. 안내 글에 "실행을 눌러 L LED가 켜지는지 보세요"를 넣습니다.
- [`meet`("내 첫 코드 업로드하기")와 겹쳐 보일 수 있음] → `board`는 켜기만 하고, `meet`는 업로드 과정과 깜빡임을 다룹니다. 두 수업의 안내 글에서 서로를 가리킵니다.
