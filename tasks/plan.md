# 구현 계획: add-board-tour-sketch ("보드 알아보기"에 실행)

Source spec: SPEC-add-board-tour-sketch.md

브랜치 `feat/board-tour-sketch`는 `main`의 `313eab0`(`split-lesson-panel`을 머지한 뒤)에서 시작했습니다. 시작할 때 `npm run check`가 통과했습니다(테스트 410개). 할 일과 확인 칸은 `tasks/todo.md`에 있습니다.

## 설계 결정

- **끝냄의 규칙은 한 함수에만 있습니다.** 남은 일을 돌려주는 `remaining()`이 `'run' | 'checks' | 'both' | null`을 정하고, `isComplete()`는 남은 일이 없는지만 봅니다. 규칙을 두 곳에 적으면 ✓와 안내가 어긋날 수 있습니다. `finish`가 없는 수업의 규칙은 전과 같습니다.
- **안내는 `finish`를 적은 수업에만 나옵니다.** `meet`와 `circuit`의 "확인" 탭은 바뀌지 않습니다.
- **안내의 칸(`role="status"`)은 늘 있고 글만 바뀝니다.** 글이 들어갈 칸이 먼저 있어야 바뀐 글이 읽힙니다(아래 "문서로 확인한 것"). 끝내면 칸이 빕니다.
- **안내는 목록 위의 "직접 해 본 것에 체크해요." 자리에 나옵니다.** 처음에는 목록 아래에 뒀는데(예전 설계), 낮은 창(1366×768, 1280×600)에서 화면 밖이었습니다(안내의 아래 끝이 377px, 칸의 끝이 274px과 236px). 같은 자리의 한 줄이라서 낮은 창에서도 보이고, 끝내서 원래 글로 돌아와도 목록이 움직이지 않습니다. 원래 글은 `role="status"` 칸의 밖에 있어서 끝냈을 때 읽히지 않습니다.
- **실행 줄은 1초 뒤 `loop()`로 옮깁니다.** LED를 켠 줄을 볼 수 있게 1초 동안 `digitalWrite` 줄을 강조하고, 그 뒤로는 실제로 되풀이되는 `void loop()` 줄에 둡니다. LED는 업로드가 끝나는 순간 바로 켜집니다.
- **끄는 것은 수업이 하지 않습니다.** 멈추면 `Workbench`가 핀 표시를 비우고 L LED를 끕니다(`meet`와 같은 길).
- **실행 안내는 개요의 첫 항목이고, "L LED" 카드의 "▶ 실행해서 보기"로 이끕니다.** 처음에는 둘째 항목이었는데, 화면 검토에서 처음 화면 밖에 있었습니다. 처음 시점에서는 점이 작은 LED를 덮어서 켜진 것을 알기 어렵고, 휴대폰에서는 스케치의 실행 단추를 누를 때 보드가 화면 밖입니다. 카드를 거치면 둘 다 풀립니다. 낮은 창(1366×768, 1280×600)에서는 첫 항목도 화면 밖이라, 요약의 첫 문장이 같은 길을 말합니다.
- **L LED 카드는 목록의 맨 뒤입니다.** 카드의 자리는 점의 위치로 정해져서 순서와 상관없고, Tab으로 가는 순서만 달라집니다. 보드를 먼저 둘러보는 지금 순서를 그대로 둡니다.

## 문서로 확인한 것 (스펙의 5번, 2026-12-17)

- `role="status"`는 `aria-live="polite"`와 `aria-atomic="true"`를 저절로 갖습니다. 글이 바뀌면 칸의 글 전체가 하던 말이 끝난 뒤에 읽힙니다. (WAI-ARIA 1.2, https://www.w3.org/TR/wai-aria-1.2/#status)
- 글이 지워지는 것은 기본으로 알리지 않습니다(`aria-relevant`의 기본값이 `additions text`). 그래서 끝냈을 때 안내가 사라지는 것은 읽히지 않습니다. (https://www.w3.org/TR/wai-aria-1.2/#aria-relevant)
- 글이 나오기 전에 그 칸에 이미 `role="status"`가 있어야 합니다(확인 절차의 첫 단계). (WCAG 기법 ARIA22, https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA22) 숨긴 칸(`hidden`인 탭)의 글이 바뀔 때는 문서에서 찾지 못했습니다. 개요 탭을 보는 동안에는 읽히지 않는다고 보고, 확인 탭을 열면 글로 읽습니다.
- `LED_BUILTIN`은 보드에 달린 LED가 이어진 핀의 번호이고, 대부분의 보드에서 13번입니다. (https://docs.arduino.cc/language-reference/en/variables/constants/ledbuiltin/)
- 스케치를 컴파일하려면 `setup()`과 `loop()`가 둘 다 있어야 하고, 아무 일도 하지 않아도(주석만 있어도) 됩니다. (https://docs.arduino.cc/built-in-examples/basics/BareMinimum/)
- `setup()`은 전원을 켜거나 리셋할 때마다 한 번만 실행되고, `loop()`는 계속 되풀이됩니다. (https://docs.arduino.cc/language-reference/en/structure/sketch/setup/, https://docs.arduino.cc/language-reference/en/structure/sketch/loop/)

## 작업 순서

- [x] 작업 1: 끝냄의 조건 (`finish`, `remaining`, `isComplete`)
- [x] 작업 2: `board`의 스케치와 동작, L LED 카드, 안내 글
- [x] 작업 3: "확인" 탭의 남은 일 안내
- [x] 작업 4: 문서와 스크린샷
- [x] 작업 5: 두 검토에서 나온 것
- [x] 확인 지점: 성공 기준 전부, 바뀌면 안 되는 것, 화면 검토와 코드 검토

## 위험과 대응

| 위험 | 대응 |
|---|---|
| 다른 수업의 끝냄이 달라짐 | `finish`가 없는 수업의 테스트를 그대로 두고, `meet`와 `circuit`을 브라우저로도 확인 |
| 카드가 하나 늘어 좁은 화면에서 겹침 | 1440 · 900 · 390px에서 카드끼리, 도구 막대와, 화면 밖으로 겹치는지 잼 |
| 낮은 창에서 안내가 코드에 밀려 보이지 않음 | 1366×768과 1280×600에서 확인 탭을 열고 봄 |
| 확인만으로 끝냈던 브라우저에서 ✓가 사라짐 | 스펙에서 받아들인 것. 확인 탭의 안내가 실행이 남았다고 알려 줌 |
