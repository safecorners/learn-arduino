---
name: verify-sketch-timing
description: 스케치의 시간(delay, 깜빡이는 박자)이 프레임 속도와 무관한지를, 정해 둔 범위의 모든 프레임 나누기로 실제 수업 코드를 돌려 확인합니다. `src/sim/program.ts`, `src/sim/clock.ts`, `src/circuit/runtime.ts`, 수업의 `program()`이나 `mount()`처럼 시간을 재는 코드를 고쳤을 때, 스케치가 있는 수업을 새로 넣거나 되살렸을 때, "느린 기기에서 깜빡임이 느려진다", "delay가 밀린다", "다시 실행하면 이상하다"를 볼 때 씁니다. 테스트가 프레임 길이 한두 가지만 보는 곳을 범위 안의 모든 경우로 봅니다.
---

# 스케치 시간 검증

## 무엇을 지키는가

- **속성.** 핀이 바뀌고 실행 기록이 남는 때는 스케치가 정한 시각 뒤의 첫 프레임입니다. 프레임이 느리거나 들쭉날쭉해도, 멈췄다 다시 실행해도 밀려 쌓이지 않습니다.
- **어기면.** 느린 기기에서 `delay(100)`이 스케치보다 길게 보입니다. 학생이 숫자를 바꿔 가며 비교한 박자가 실제 보드와 달라지고, 빠른 개발용 컴퓨터에서는 드러나지 않습니다.

테스트(`src/sim/program.test.ts`의 "프레임 길이가 달라도 같은 시각에 실행해요")는 프레임 길이 두 가지를 봅니다. 이 검사는 범위 안의 모든 프레임 나누기를 봅니다.

## 무엇을 쓰는가

모델을 따로 만들지 않습니다. `src`의 실제 수업 코드를 vitest로 돌리는 전수 탐색입니다(`check/timing.check.ts`).

- 이 질문은 코드의 산술에 달려 있습니다. `wake = clock.now + wait`(스케치의 시각에서 잼)와 `phaseEnd = now + interval`(프레임의 시각에서 잼)의 차이가 전부입니다. 손으로 옮긴 모델(TLA+ 같은)은 그 한 줄을 그대로 옮겨야만 뜻이 있어서, 코드와 어긋나기 쉽습니다.
- TypeScript 코드에 바로 돌리는 검증기는 없습니다. 대신 동작이 React와 WebGL 없이 돌고 시간이 인자로만 들어와서(`update(now, dt)`), 프레임 간격의 모든 나열을 실제 코드에 넣어 볼 수 있습니다.
- 저장소가 이미 쓰는 vitest만 있으면 돕니다. 새로 깔 것이 없습니다.

통과는 "범위 안의 모든 경우"에 대한 것입니다. 모든 길이, 모든 값에 대한 증명이 아닙니다(아래 "범위와 가정").

## 언제 돌리는가

아래 가운데 하나라도 바뀌면 돌립니다. 바뀌었는지는 동기화 커밋에서부터 봅니다.

```bash
git diff --stat ed3fa7d -- src/sim src/circuit/runtime.ts src/circuit/assemble.ts src/scene/stage.ts src/lessons src/components/Workbench.tsx
```

| 검사가 돌리는 것 | 코드 | 검사에서의 자리 |
|---|---|---|
| 프레임 한 번 | `Stage.frame()`(`src/scene/stage.ts`): `dt = Math.min(now - this.last, 100)`, `onTick(now, dt)` → `Runner.tick()`(`src/sim/runner.ts`) → `rig.update(now, dt)` | `Session.step(gap)` |
| 실행 시작 | `Runner.run()`의 1000ms 뒤 `rig.start(io)` | `Session.start()` |
| 멈춤 | `Runner.stop()`의 `rig.stop()` | `Session.stop()` |
| 회로 수업의 동작 | `mountCircuit()`(`src/circuit/assemble.ts`)은 `start`, `update`, `stop`을 `createRuntime()`(`src/circuit/runtime.ts`)에 그대로 넘깁니다 → 수업의 `program()` → `createProgram()`(`src/sim/program.ts`), `SimClock`(`src/sim/clock.ts`) | `mount()` |
| 장면 수업의 동작 | 수업의 `mount()`. `src/lessons/start/board.ts`는 지난 시간(`dt`)을 직접 모으고, `src/lessons/day1/meet.ts`는 `createProgram()`(`src/sim/program.ts`)과 `SimClock`에 넘깁니다 | `mount()` |
| 일어난 일 | `SimIO.pin`, `SimIO.log`(`src/components/Workbench.tsx`의 `io`) | `Session`의 `io` |
| 수업과 값 | `lessons`(`src/lessons/index.ts`) 가운데 `code`가 있는 것, 수업의 `params` | `valueSets()` |

프레임 한 번은 코드에서도 끊기지 않는 한 걸음입니다. `Stage.frame()`이 `rig.update()`를 같은 호출 안에서 부르고, 시작과 멈춤은 그 사이에 끼어들지 못합니다(자바스크립트는 한 번에 하나만 돕니다).

**동기화 커밋: `ed3fa7d`** (2026-12-23, `fix-meet-blink-drift`가 main에 들어간 커밋). 이 커밋에서 위의 표가 코드와 맞는 것을 줄마다 확인했고, 검사는 "지금의 결과"와 같았습니다. 처음 맞춘 커밋은 `6cbd540`이고, 그 사이에 표의 코드에서 바뀐 것은 `meet.ts`(동작을 `createProgram()`으로 옮김)와 지운 `src/sim/timeline.ts`뿐입니다. 표의 코드가 그 뒤로 바뀌었으면, 검사가 여전히 그 코드를 앱과 같은 방식으로 돌리는지 표를 한 줄씩 확인한 뒤에만 이 커밋과 위 명령의 커밋을 새 커밋으로 올립니다. 확인하지 않고 올리지 않습니다.

스케치가 있는 수업은 `lessons`에서 저절로 잡힙니다. 수업을 새로 넣거나 되살리면 검사가 그 수업도 돌립니다.

## 돌리는 법

```bash
npx vitest run --config .claude/skills/verify-sketch-timing/vitest.config.ts
```

14초쯤 걸립니다(2026-12-23, 수업 셋, 실행 3,211,068번). `npm test`와 따로 돌아서 `npm run check`에는 들어가지 않습니다.

지금의 결과입니다. 이것과 같으면 바뀐 것이 없는 것입니다.

```
board: 값 1벌, 실행 458,724번, 어긴 경우 없음
meet: 값 2벌, 실행 917,448번, 어긴 경우 없음
blink: 값 4벌, 실행 1,834,896번, 어긴 경우 없음
Tests  4 passed (4)
```

## 결과 읽기

- **`4 passed`.** 속성이 범위 안에서 지켜집니다. "알려진 발견"이 함께 나오면 그 수업은 빼고입니다(지금은 없음).
- **알려진 발견이 없는 수업이 실패.** 검사가 어긴 경우 가운데 프레임 수가 가장 적은 것을 풀어 씁니다. 읽는 법:
  - `프레임 간격 […]ms로 실행했어요`: 그 간격으로 `update()`를 불렀습니다. `먼저 프레임 간격 […]`이 있으면 그만큼 돌리다 `stop()`하고 다시 `start()`했습니다.
  - 줄마다 일어난 일 하나: 몇 번째 프레임에서였는지, 첫 변화 뒤 몇 ms였는지, 스케치의 시간표로는 몇 ms인지. 시간표는 1ms 프레임으로 잰 것이라 스케치의 숫자보다 1ms 작게 나올 수 있습니다(`delay(50)` 뒤의 일이 49ms).
  - `← 여기서 어겨요`나 마지막 두 줄이 어긴 곳입니다.
- **알려진 발견이 있는 수업이 "이제 속성을 지켜요"로 실패.** 고쳐진 것입니다. `check/timing.check.ts`의 `KNOWN`과 아래 "알려진 발견"에서 그 수업을 지웁니다.

진짜 버그인지, 검사가 코드와 어긋난 것인지 가립니다.

- 진짜 버그: 풀어 쓴 프레임 시각을 그 수업의 코드에 손으로 넣어 보면 같은 일이 일어납니다. 보통 수업 하나나 `createProgram()`을 쓰는 수업 전부에서만 실패합니다. 다음 때를 `clock.now`가 아니라 프레임의 시각(`now`, `clock.frame`)에서 다시 재거나, `stop()`과 `start()`에서 되돌리지 않은 값이 있는지 봅니다.
- 검사가 어긋남: 예외로 죽거나(`stage`의 무엇이 `undefined`), `board`까지 모든 수업이 한꺼번에 실패하거나, "일의 순서가 달라요"가 값이나 프레임과 상관없이 나옵니다. 위 표의 코드가 바뀐 것입니다(`Stage.frame()`이 `dt`를 다르게 자름, `SimIO`에 새 통로가 생김, 수업의 `mount()`가 3D 장면을 꼭 필요로 함). `Session`과 `mount()`를 코드에 맞게 고칩니다.
- 속성이 맞지 않는 수업: 일어나는 일이 시간만으로 정해지지 않는 수업(난수, 실행 중에 누르는 버튼)은 기준 시간표가 하나가 아닙니다. 그 수업을 조용히 빼지 않습니다. 사용자에게 알리고, 입력을 정해 넣는 방법으로 검사를 넓힙니다.

속성을 어기는 코드를 찾으면 풀어 쓴 경우와 함께 보고합니다. 통과시키려고 속성, `GAPS`, `DEPTH`, `drift()`를 약하게 고치지 않습니다. 제품 코드는 사용자가 고치라고 할 때 고칩니다.

## 범위와 가정

확인한 것:

- 스케치가 있는 수업 전부(지금은 `board`, `meet`, `blink`)
- 프레임 간격 `16.67`, `33.33`, `60`, `100`ms의 모든 나열, 길이 1에서 9까지(349,524가지). 시뮬레이션 시간으로 0.9초까지입니다.
- 멈췄다 다시 실행: 프레임 1~2개를 돌리고 `stop()`, `start()`한 뒤 길이 1에서 6까지의 모든 나열(109,200가지)
- 값: 슬라이더 값마다 가장 작은 값과 그다음 값(`blink`는 50, 100ms씩 네 벌, `meet`은 100, 200ms). 변화가 잦은 값이라 적은 프레임 수에서 여러 번 깜빡입니다.
- 기준 시간표는 같은 코드를 1ms 프레임으로 돌려 얻습니다. 그래서 1ms보다 작은 어긋남은 보지 못합니다.

확인하지 않은 것:

- 스케치의 숫자와 동작이 원본과 맞는지. 기준이 같은 코드에서 나오므로, 어느 프레임에서나 똑같이 틀린 것(예: `delay`가 늘 두 배)은 잡지 못합니다. 그것은 수업 테스트(`src/lessons/day1/day1.test.ts`, `src/lessons/lessons.test.ts`)가 봅니다.
- 100ms보다 긴 프레임. `Stage.frame()`이 `dt`를 100으로 자르므로 스케치의 시간이 느려집니다. `now`를 읽는 코드와 `dt`를 읽는 코드가 여기서 갈립니다.
- 실행 중에 값을 바꾸는 것, 0.9초보다 긴 실행, 기본값(`blink` 200/800ms, `meet` 1000ms)처럼 긴 `delay`
- 실행 줄 강조(`SimIO.highlight`). 한 프레임에 여러 줄이 겹치면 마지막 줄만 보이는 것이 의도입니다.
- `Runner`의 업로드 타이머(450ms, 1000ms)와 상태(`idle`, `uploading`, `running`), React와 3D 화면. 화면은 `verify-arduino-lab` 스킬이 봅니다.
- 한 프레임의 토막 수 제한(`program.ts`의 `MAX_STEPS` 5000). 이 범위에서는 한 프레임에 많아야 수십 토막이라 닿지 않습니다.

## 알려진 발견

지금은 없습니다. `check/timing.check.ts`의 `KNOWN`도 비어 있습니다.

고친 것:

- **`meet`: 깜빡일 때마다 프레임이 늦은 만큼 밀리던 것** (2026-12-23에 `6cbd540`에서 찾음, 같은 날 `fix-meet-blink-drift`에서 고침). `update(now)`가 다음 깜빡임을 그 프레임의 시각에서 다시 쟀습니다(`phaseEnd = now + interval`). 가장 짧은 경우는 `interval` 100ms, 프레임 간격 16.67, 60, 100, 60ms였습니다(4번째 프레임에 와야 할 HIGH가 오지 않음). `meet`의 동작을 `blink`처럼 `createProgram()`으로 옮겨 스케치의 시각에서 재게 했고, 같은 경우가 `src/lessons/day1/day1.test.ts`의 "프레임이 늦어도 다음 깜빡임이 밀리지 않아요"로 남아 있습니다.

## 검사가 살아 있는지

실패하는 것을 본 적 없는 검사는 아무것도 증명하지 않습니다. 2026-12-23에 실제 코드를 두 가지로 망가뜨려 검사가 잡는 것을 봤습니다(`meet`을 `createProgram()`으로 옮긴 뒤에 한 번 더 했습니다). 검사나 `Session`을 고쳤으면 같은 것을 다시 해 봅니다. 끝나면 `git checkout src/sim/program.ts`로 되돌리고 다시 돌려 위 "지금의 결과"와 같은지 봅니다.

- **밀림.** `src/sim/program.ts`에서 `wake = clock.now + Math.max(0, result.value)`의 `clock.now`를 `clock.frame`으로 바꿉니다. `blink`가 값 네 벌 모두에서, `meet`이 값 두 벌 모두에서 실패합니다. `blink`의 가장 짧은 경우는 3프레임입니다(`{"onMs":50,"offMs":50}`, 간격 16.67, 16.67, 100ms: LOW가 3번째 프레임에 일어나고, 그 프레임까지 일어났어야 할 다음 HIGH가 일어나지 않음). `meet`은 고치기 전과 같은 경우입니다(`{"interval":100}`, 간격 16.67, 60, 100, 60ms).
- **다시 실행.** 같은 파일의 `start()`에서 `clock.reset()`을 지웁니다. `blink`가 "먼저 프레임 간격 [16.67]ms로 실행하다 멈추고, 다시 실행했어요"로 실패합니다(다시 실행한 뒤의 33.33ms 프레임 하나에 HIGH와, 49ms 뒤에 올 LOW가 함께 일어남). `meet`도 같은 까닭으로 실패합니다(`{"interval":100}`, 먼저 60ms 프레임 하나, 다시 실행한 뒤 60ms 프레임 하나). `board`의 결과는 그대로입니다.

두 번째는 처음에 잡지 못했습니다. 속성에 "스케치의 0ms는 실행을 시작한 때와 첫 프레임 사이에 있다"가 빠져 있었고, `drift()`에 그 조건을 넣은 뒤에 잡았습니다.

## 코드가 바뀌면

- 시간을 재는 방식을 일부러 바꿨으면(예: 기다리지 않는 `loop()` 한 바퀴의 `LOOP_MS`) 기준 시간표는 같은 코드에서 다시 나오므로 검사는 그대로 돌립니다. 통과하면 위 표를 확인하고 동기화 커밋을 올립니다.
- `Stage.frame()`의 `dt` 자르기가 바뀌면 `GAPS`의 가장 큰 값을 맞춥니다.
- `SimIO`에 통로가 생기면(되살릴 수업의 시리얼 출력 등) `Session`의 `io`에 받아 적는 줄을 더합니다. 받아 적지 않은 통로의 시간은 확인하지 않은 것입니다.
- 범위(`GAPS`, `DEPTH`, 값)를 넓히면 실행 수가 4배씩 늡니다. 줄일 때는 줄인 까닭과 "범위와 가정"을 함께 고칩니다.
- 표의 코드가 이 검사를 거치지 않고 바뀐 채로 쌓였으면 `/pstack:maintain-formal-verification-skill`로 맞춥니다.
