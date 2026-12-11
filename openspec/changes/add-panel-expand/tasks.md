# Tasks

## 1. 펼치기

- [ ] 1.1 `Workbench`에 `expanded` 상태를 두고 `.panel`에 `data-expanded`를 붙인다. `globals.css`에 폭 1101px 이상에서만 듣는 펼친 배치를 더한다. 브라우저에서 스케치를 펼쳤을 때 코드 창이 남은 높이를 쓰고 그 안에서 스크롤되는지 확인한다.
- [ ] 1.2 스케치 머리에 `#expand-sketch`, 탭 줄에 `#expand-info` 단추를 더한다(`aria-pressed`, "펼치기" / "접기"). 스케치가 없는 수업과 폭 1100px 미만에서 보이지 않는지 확인한다.
- [ ] 1.3 한쪽을 펼치면 다른 쪽이 풀리고, 수업 정보를 펼친 채 실행하면 풀리는지(실행 단추, `Space`, 조작 카드의 "실행해서 보기") 확인한다.
- [ ] 1.4 스케치를 펼친 채 실행했을 때 실행 줄이 코드 창 안에서 따라오는지, 펼친 채 창을 좁히면 내용이 모두 다시 보이는지 확인한다.

## 2. 시리얼 모니터의 높이

- [ ] 2.1 `src/lib/layout.ts`에 높이의 범위와 `clampSerialHeight()`, 저장 값 `serialHeight`를 더하고 `layout.test.ts`에서 범위, 걸음, 잘못 저장된 값, 예전 저장 값을 확인한다.
- [ ] 2.2 `SerialMonitor`에 손잡이를 더한다(포인터 끌기, 키보드, 두 번 누르기, `role="separator"`와 값). 끄는 동안에는 저장하지 않고 놓을 때 저장하는지 확인한다.
- [ ] 2.3 `add-keyboard-shortcuts`의 양보 목록에 `[role="separator"]`를 더하고 `shortcuts.test.ts`에 경우를 더한다. 손잡이에 초점을 두고 방향키를 눌렀을 때 시점이 움직이지 않는지 브라우저에서 확인한다.
- [ ] 2.4 높이가 수업을 옮기고 새로 고쳐도 그대로인지, "실행 기록"으로 이름이 바뀌는 수업에서도 같은지 확인한다.

## 3. 전체 확인과 문서

- [ ] 3.1 `npm run check`와 `openspec validate --all`이 통과한다.
- [ ] 3.2 Playwright로 스펙의 시나리오를 폭 1440px과 900px, 390px에서 확인하고, 스케치를 펼친 화면과 높이를 바꾼 화면의 스크린샷을 `docs/screenshots/panel-expand/`에 둔다.
- [ ] 3.3 `docs/TASKS.md`의 변경 표와 "화면" 목록, `README.md`를 고친다.
