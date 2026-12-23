# 구현 계획: fix-meet-blink-drift (`meet`의 깜빡임이 밀리는 문제)

Source spec: SPEC-fix-meet-blink-drift.md (2026-12-23)

브랜치 `claude/charming-elion-c80624`는 `main`의 `5abdbdb` 위에 있습니다(`6cbd540`에서 시작했고, 구현하는 사이 main에 들어온 스킬 커밋으로 빨리 감음). 할 일과 확인 칸은 `tasks/todo.md`에 있습니다.

## 코드에서 확인한 것

- **프레임 한 번** (`src/scene/stage.ts`의 `Stage.frame()`): `dt = Math.min(now - this.last, 100)`, `onTick(now, dt)` → `Runner.tick()` → `rig.update(now, dt)`. `now`는 화면이 주는 시각 그대로이고, `dt`만 100ms에서 잘립니다.
- **`createProgram()`** (`src/sim/program.ts`): `update(_now, dt)`가 `clock.frame += dt`로 스케치의 시간을 모으고, 다음에 깨어날 때를 `wake = clock.now + wait`로 스케치의 시각에서 잽니다. 한 프레임에 깨어날 때가 여럿이면 차례로 모두 실행합니다. `start()`가 시계를 되돌립니다(`clock.reset()`).
- **실행 줄** (`a.delay(ms, snippet, nth)`): 방금 실행한 줄들과 `delay` 줄에 `Math.min(120, 기다리는 시간 / 줄 수)`씩 줍니다. 줄이 둘이면 `Math.min(120, interval / 2)`로, `meet`이 손으로 적은 식과 같습니다.
- **받는 것** (`createProgram(host, def)`의 `host`): `values`와 `clock`만 읽습니다. 회로 수업은 `createRuntime()`이 `SimClock`을 만들어 넘기고, `meet`은 `mount()`가 만들어 넘깁니다.
- **핀** (`src/components/Workbench.tsx`의 `io.pin`): `D13`이면 보드의 L LED를 켜고 끕니다. 멈추면 `Runner`의 `onState('idle')`에서 핀 표시를 비우고 L LED를 끕니다. 수업이 멈출 때 LOW를 내보내지 않아도 됩니다(전과 같음).
- **`Timeline`** (`src/sim/timeline.ts`): `src`에서 쓰는 곳이 `meet.ts` 하나입니다(`grep`). 태그 `all-lessons-2026-12-11`에서는 `meet.ts`와 `extra/knob.ts`가 썼습니다.

## 설계 결정

- **`meet`의 동작을 `createProgram()`으로 옮겨 씁니다.** `phaseEnd += interval`은 고르지 않습니다. 까닭은 스펙의 "고친 방법과 고른 까닭"에 있습니다(탭이 가려졌다 돌아올 때 프레임마다 깜빡이는 문제가 새로 생김, 시간을 재는 코드를 한 곳에).
- **수업은 `SceneLesson` 그대로입니다.** `mount()`가 `SimClock`과 지금 값을 읽는 객체를 `createProgram()`에 넘기고, 돌려받은 동작의 `start` · `update` · `stop`을 부릅니다.
- **핀은 수업이 직접 내보냅니다**(`io.pin('D13', …)`). `createProgram()`의 `a`에는 핀이 없습니다(회로 수업은 장치가 내보냄). 차례는 전처럼 핀 → 실행 기록입니다.
- **`setup()`은 옮겨 적지 않습니다.** `pinMode` 줄을 `a.line()`으로 알리면 실행을 시작할 때 그 줄이 강조돼 화면이 달라집니다(스펙의 "정해야 할 것" 1번).
- **`Timeline`을 지웁니다.** 쓰는 곳이 없어집니다.

## 작업 순서

1. 재현을 실패하는 테스트로 쓰기, 바뀌면 안 되는 것을 붙잡는 테스트 쓰기 (`day1.test.ts`)
2. 고치기 전 화면의 박자를 브라우저로 재 두기
3. `meet.ts`를 `createProgram()`으로 옮기기, `timeline.ts` 지우기
4. `npm run check`, 전수 탐색(`verify-sketch-timing`), `KNOWN`과 스킬 문서에서 `meet` 지우기
5. 브라우저로 `/lessons/meet` 확인, `run-sketch` 여정에 `meet`의 박자 더하기
6. 문서(`README.md`, `docs/TASKS.md`), 커밋

## 위험과 대응

| 위험 | 대응 |
|---|---|
| 옮겨 쓰면서 실행 줄의 차례나 머무는 시간이 달라짐 | 고치기 전 코드에서 통과하는 테스트로 붙잡아 둠(줄과 차례). 브라우저에서 실행 줄을 봄 |
| 실행 기록의 글이나 차례가 달라짐 | 테스트가 글을 그대로 견줌 |
| 다시 실행했을 때 앞선 실행의 시간이 남음 | `createProgram()`의 `start()`가 시계를 되돌림. 테스트와 전수 탐색의 "멈췄다 다시 실행"이 봄 |
| 스케치 글자가 달라짐 | 코드 템플릿은 건드리지 않음. 원본 일치 테스트가 봄 |
| `Timeline`을 지워 다른 곳이 깨짐 | `grep`으로 쓰는 곳이 없는 것을 확인, 타입 검사와 빌드 |
