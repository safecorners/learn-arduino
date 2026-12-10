# Tasks

## 1. 끝냄의 조건

- [ ] 1.1 `src/lessons/types.ts`에 `finish`를 더하고 `src/lib/progress.ts`의 `isComplete()`가 이를 따르게 한다. `remaining()`을 더한다. `progress.test.ts`에서 실행만, 확인만, 둘 다, 체크를 풀었다 다시 한 경우와 다른 수업의 규칙이 그대로인지 확인한다.
- [ ] 1.2 `Checklist`에 남은 일 안내를 더한다(`finish`가 있는 수업만, `role="status"`). 세 문장과 끝냈을 때 사라지는 것을 브라우저에서 확인한다.

## 2. 보드 수업

- [ ] 2.1 `src/lessons/start/board.ts`에 스케치와 동작(`setup`에서 L LED 켜기, 빈 `loop`), `finish: 'run-and-checks'`, L LED 카드를 더한다. 안내 글에 실행을 넣는다.
- [ ] 2.2 `src/lessons/lessons.test.ts`에서 `board`의 기대값을 고친다(스케치 있음, 부품 일곱, 진도 29 그대로). 스케치의 강조 줄이 코드에 있는지, 실행하면 L LED가 켜지고 멈추면 꺼지는지 테스트한다.
- [ ] 2.3 브라우저에서 실행 → `D13 HIGH`, "복사"한 스케치, 일곱 카드가 겹치지 않는지(폭 1440px, 900px, 390px), 맥박 고리가 일곱 점에서 도는지 확인한다.

## 3. 전체 확인과 문서

- [ ] 3.1 `npm run check`와 `openspec validate --all`이 통과한다.
- [ ] 3.2 Playwright로 스펙의 시나리오를 확인한다: 확인만, 실행만, 두 순서, 체크 풀기, 새로 고침, 진도 "0/29" → "1/29", `meet`는 실행만으로 끝남.
- [ ] 3.3 `docs/TASKS.md`(변경 표, S의 설명), `README.md`를 고치고 스크린샷을 `docs/screenshots/board-tour/`에 더한다.
