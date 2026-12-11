# Tasks

## 1. 시리얼 모니터의 높이

- [x] 1.1 `src/lib/layout.ts`에 높이의 범위와 `clampSerialHeight()`, 저장 값 `serialHeight`를 더하고 `layout.test.ts`에서 범위, 걸음, 잘못 저장된 값, 예전 저장 값을 확인한다.
- [x] 1.2 `SerialMonitor`에 손잡이를 더한다(포인터 끌기, 키보드, 두 번 누르기, `role="separator"`와 값). 끄는 동안에는 저장하지 않고 놓을 때 저장하는지 확인한다.
- [x] 1.3 `add-keyboard-shortcuts`의 양보 목록은 `role="separator"`를 이미 조절기로 본다(`shortcuts.ts`의 `CONTROL_ROLES`, `shortcuts.test.ts`에 경우가 있음). 손잡이에 초점을 두고 방향키와 `Home`, `Space`를 눌렀을 때 시점이 움직이거나 스케치가 실행되지 않는지 브라우저에서 확인한다.
- [x] 1.4 높이가 수업을 옮기고 새로 고쳐도 그대로인지, "실행 기록"으로 이름이 바뀌는 수업에서도 같은지 확인한다.

## 2. 펼치기 빼기

- [x] 2.1 스케치 펼치기와 수업 정보 펼치기를 걷어낸다: 단추(`#expand-sketch`, `#expand-info`), `Workbench`의 펼친 상태와 `data-expanded`, `.sketch-body`, `globals.css`의 펼친 배치, `CodePanel`의 실행 줄 따라가기, `src/lib/scroll.ts`와 테스트. `Workbench.tsx`, `CodePanel.tsx`, `LessonInfo.tsx`가 이 변경 전과 같은지 확인한다.
- [x] 2.2 수업 패널이 전처럼 한 줄로 스크롤되고, 실행하면 코드가 보이게 내려가는지 브라우저에서 확인한다.

## 3. 전체 확인과 문서

- [x] 3.1 `npm run check`와 `openspec validate --all`이 통과한다.
- [x] 3.2 Playwright로 스펙의 시나리오를 폭 1440px과 900px, 390px에서 확인하고, 높이를 바꾼 화면의 스크린샷을 `docs/screenshots/serial-height/`에 둔다.
- [x] 3.3 `docs/TASKS.md`의 변경 표와 "화면" 목록, `README.md`, `docs/reference-app-comparison.md`의 결정 7을 고친다.
