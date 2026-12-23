# 스케치 실행과 멈춤

스케치가 있는 수업(`board`, `meet`, `blink`)에서 스케치를 실행하면 1초쯤 업로드 안내가 나온 뒤 스케치대로 핀이 바뀌고, 보드의 L LED와 핀 표시, 실행 기록, 강조된 코드 줄이 그것을 따라갑니다. 멈추면 모두 처음으로 돌아갑니다. `circuit`에는 스케치가 없어서 실행 단추도 없습니다.

## Sub-features

- `run-button`: 스케치 제목 줄의 "▶ 실행"으로 실행하고 "■ 멈춤"으로 멈춤
- `run-upload`: 실행하면 "업로드 중"이 되고 실행 기록에 `스케치 컴파일 중…`, `보드에 업로드 중…`, `업로드 완료.`가 차례로 나온 뒤 "실행 중"
- `run-pins`: 실행 중에 핀 표시와 L LED가 스케치의 시간대로 바뀌고, 실행 기록에 `LED_BUILTIN(13) → HIGH` / `LOW`가 쌓이고, 실행하는 코드 줄이 강조됨
- `run-beat`: 깜빡임이 잦아도(간격 100ms) 박자가 프레임이 늦은 만큼 밀려 쌓이지 않음
- `run-stop`: 멈추면 "대기", 핀 표시가 비고, L LED가 꺼지고, 실행 기록이 더 늘지 않음
- `run-space`: Space로 실행하고 멈춤
- `run-card`: 조작 카드의 "▶ 실행해서 보기"로 실행하고 "■ 멈춤"으로 멈춤
- `run-done`: 실행이 시작되면 그 수업이 실행해 본 수업으로 저장되고 진도가 오름

## How to get to it (user POV)

- `/lessons/blink`(또는 `board`, `meet`)의 수업 패널에서 "스케치" 제목 옆의 "▶ 실행" 단추를 누릅니다.
- 3D 화면이나 빈 곳을 누른 뒤 Space를 누릅니다.
- 3D 화면에서 부품 카드(예: "L LED")를 눌러 조작 카드를 열고 아래의 "▶ 실행해서 보기"를 누릅니다.

## Driving it with lab.mjs

Preconditions:

- `LAB doctor`가 모두 `✓`이고 프레임 수가 30 이상입니다.
- 새 컨텍스트입니다: `blink`의 값은 기본값(켜짐 200ms, 꺼짐 800ms)이고 진도는 `0/4`입니다.

- **한 번에.** `node .claude/skills/verify-arduino-lab/scripts/lab.mjs drive .claude/skills/verify-arduino-lab/scripts/journeys/run-sketch.mjs`를 실행합니다. 아래 걸음을 모두 지나고 `통과: 21/21`로 끝납니다.
- **열기.** `await lab.open('blink')`. `lab.runState()`가 `idle`, `lab.pins()`가 빈 글입니다. `lab.snap('board-led')`로 꺼진 L LED를 찍어 둡니다.
- **실행 단추.** `await page.click('#run-sketch')`. 곧바로 `lab.runState()`가 `uploading`이고, `page.waitForSelector('#serial-status[data-state="running"]')`가 1초쯤 뒤에 풀립니다. `#run-sketch`의 글이 `■ 멈춤`입니다.
- **핀의 박자.** `await lab.watchPins(3300)`. HIGH가 이어진 시간이 200±70ms, LOW가 800±70ms입니다(2026-12-23에 잰 값: HIGH 200, 200, 201 / LOW 800, 791).
- **L LED.** 핀 표시에 `HIGH`가 보일 때 `lab.glow(꺼진 것, await lab.snap('board-led'))`의 `count`가 20 이상입니다(잰 값 38). `proof.shot('2-running-high')`.
- **실행 줄과 기록.** `#code .line.is-active`가 있고, `lab.serial()`의 첫 다섯 줄이 `스케치 컴파일 중…`, `보드에 업로드 중…`, `업로드 완료.`, `LED_BUILTIN(13) → HIGH`, `LED_BUILTIN(13) → LOW`입니다.
- **멈춤.** `await page.click('#run-sketch')`. `lab.runState()`가 `idle`, `lab.pins()`가 빈 글이고, 1.2초 뒤에도 `lab.serial()`의 줄 수가 그대로이며, L LED의 `glow().count`가 5 이하입니다.
- **진도.** `lab.storage()['arduino-lab:done']`에 `blink`가 있고 `#progress-text`가 `1/4`입니다.
- **Space.** `await page.locator('#scene').click({ position: { x: 12, y: 12 } })` 뒤 `await page.keyboard.press('Space')`. `running`이 되고, 한 번 더 누르면 `idle`입니다.
- **조작 카드.** `await lab.inspect('board-led')` 뒤 `await page.click('#run-from-part')`. `running`이 되고 단추의 글이 `■ 멈춤`입니다. 한 번 더 누르면 `idle`입니다.
- **밀리지 않는 박자.** `await lab.open('meet')`. 코드의 값 단추(`#code .code-param[data-param="interval"]`의 첫째)를 눌러 L LED의 조작 카드를 열고, `#card-param-interval`에 초점을 둔 채 Home을 눌러 `100 ms`로 줄입니다. `#run-from-part`로 실행하고 `await lab.watchPins(3300)`. 둘째 변화부터 k번째 변화가 그 뒤 k × 100ms에서 40ms 안에 있습니다(2026-12-23에 잰 값: 33번 바뀌고 모두 0ms. 고치기 전의 `meet`은 사이가 100 또는 108ms였고 31번 뒤에 75ms 밀림). 실행 기록의 넷째 줄부터 `LED_BUILTIN(13) → HIGH`, `LOW`가 번갈아 나옵니다.

## Gotchas

- 실행 단추를 누른 직후에는 초점이 그 단추에 있습니다. 그때의 Space는 단축키가 아니라 단추가 받습니다. `run-space`를 보려면 먼저 3D 화면의 빈 곳을 누릅니다.
- 업로드는 1초 걸립니다. `running`을 기다리지 않고 핀 표시를 읽으면 비어 있습니다.
- 핀 표시의 글은 `D13HIGH`처럼 붙어 있습니다. `includes('HIGH')`로 봅니다.
- `watchPins`의 첫 토막과 마지막 토막은 잘려 있어서 길이를 재지 않습니다.
- `board`의 스케치는 `setup()`에서 L LED를 켜기만 합니다. 핀이 `HIGH`로 한 번 바뀌고 그대로입니다.
- 박자가 밀리는지는 여러 번 깜빡인 뒤의 때로 봅니다. 한 박자의 길이만 재면 프레임 하나의 오차(±70ms로 견줌)에 묻힙니다. 프레임 나누기의 모든 경우는 `verify-sketch-timing` 스킬이 봅니다.
- `meet`의 값은 `interval` 하나이고 두 `delay`가 함께 바뀝니다. 코드의 값 단추도 둘이라 첫째를 누릅니다.
- 진도는 실행 단추를 누른 때가 아니라 업로드가 끝나 실행이 시작된 때에 오릅니다.
