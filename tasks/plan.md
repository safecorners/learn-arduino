# 구현 계획: split-lesson-panel (위아래로 나눈 수업 패널)

Source spec: SPEC-split-lesson-panel.md

브랜치 `feat/split-panel`은 `fix-stage-pointing`의 끝(`6c7a637`)에서 시작했습니다. 앞 변경 둘(`move-sketch-values-to-parts`, `fix-stage-pointing`)이 아직 머지되지 않았고, 이 변경이 같은 파일(`Workbench.tsx`, `globals.css`, `docs/TASKS.md`)을 고치기 때문입니다. 할 일과 확인 칸은 `tasks/todo.md`에 있습니다.

## 잰 것 (고치기 전, 2026-12-16)

| | 패널 | 수업 정보 | 코드 | 실행 기록 |
|---|---|---|---|---|
| `meet` 1440×900 | 844px에 997px | 453px | 271px (11줄) | 193px |
| `blink` 1440×900 | 844px에 995px | 407px | 315px (11줄) | 193px |

탭의 아래쪽은 수업 정보의 위에서 114px입니다.

## 설계 결정

- **넓은 배치의 규칙만 더합니다.** `@media (width > 1100px)` 안에만 써서 좁은 배치의 규칙은 한 줄도 바뀌지 않습니다.
- **줄어드는 차례: 코드 → 수업 정보 → 패널.** 자리가 모자라면 먼저 코드 칸이 네 줄까지 줄고, 그다음 수업 정보가 180px(제목, 탭, 글 두 줄 반. 줄이 중간에서 끊겨야 아래에 더 있다는 것이 보임)에서 126px(제목과 탭)까지 줄고, 그래도 모자란 아주 낮은 창에서만 패널이 전처럼 통째로 스크롤합니다. 실행 기록을 480px까지 높이면 1440×900에서도 둘째 단계까지 갑니다(844 − 480px 칸과 머리 = 243px).
- **`.sketch`는 넓은 배치에서 `display: contents`입니다.** 이 차례를 flex의 줄어드는 비율로 정하려면 수업 정보와 코드가 같은 flex의 항목이어야 합니다. 구역(`section`)의 이름과 id는 그대로이고 상자만 없어집니다. 스크립트로 높이를 재지 않습니다.
- **`revealSketch()`는 지웁니다.** 좁은 배치에서는 패널이 스스로 스크롤하지 않아 전에도 아무 일을 하지 않았습니다.
- **`hasOwnScroller`와 `scrollerOf`의 코드는 그대로입니다.** 앞의 것은 코드 칸 자신부터 살피고, 뒤의 것은 넘치는 조상이 없으면 옮길 것이 없습니다. 설명만 고칩니다.

## 문서로 확인한 것 (스펙의 5번)

- 스크롤 영역인 flex 항목의 자동 최소 크기는 0입니다. `min-height: 0`을 따로 쓰지 않아도 됩니다. (CSS Flexbox 4.5, https://www.w3.org/TR/css-flexbox-1/#min-size-auto)
- 스크롤 영역은 자신이나 안의 요소 하나가 Tab으로 닿아야 합니다. (ACT 0ssw9k, https://www.w3.org/WAI/standards-guidelines/act/rules/0ssw9k/) 크롬은 안에 초점을 받는 요소가 있으면 영역에 저절로 초점을 주지 않고, 그 요소에서 방향키로 스크롤합니다. (https://developer.chrome.com/blog/keyboard-focusable-scrollers) 코드 칸에는 값 단추가 있습니다. 개요에는 글뿐이라 탭의 내용(`tabpanel`)에 `tabIndex={0}`을 줍니다.
- `scrollIntoView`는 기본으로 바깥 스크롤 영역과 페이지까지 모두 옮깁니다. (https://developer.mozilla.org/en-US/docs/Web/API/Element/scrollIntoView) 그래서 좁은 배치에서 옮기지 않는 `followsChange`는 그대로 필요합니다.

## 작업 순서

- [x] 작업 1: 패널을 두 구역으로 나눈다
- [ ] 작업 2: 문서와 스크린샷
- [ ] 확인 지점: 브라우저(Chromium, WebKit), 바뀌면 안 되는 것, 화면 검토와 코드 검토

## 위험과 대응

| 위험 | 대응 |
|---|---|
| 좁은 배치가 달라짐 | 900px과 390px에서 패널 안 모든 요소의 자리를 고치기 전 빌드와 견줌 |
| `display: contents`로 구역의 이름이 사라짐 | 접근성 트리에서 "스케치" 구역이 남았는지 확인 |
| 탭 내용이 초점을 받으면서 Space(실행)가 달라짐 | 넘칠 때만 스크롤이 이기고, 넘치지 않으면 실행하는지 확인 |
