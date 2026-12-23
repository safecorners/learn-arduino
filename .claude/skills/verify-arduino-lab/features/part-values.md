# 조작 카드에서 값 바꾸기

값은 모두 3D 화면의 조작 카드에서 바꿉니다. 부품 카드를 누르거나 코드의 테두리 있는 값을 누르면 그 부품의 조작 카드가 열리고, 값을 바꾸면 코드와 3D 화면, 실행 중인 동작이 함께 바뀝니다. 바꾼 값은 브라우저에 남고, "복사"는 지금 값이 채워진 스케치를 줍니다.

## Sub-features

- `value-from-code`: 코드의 값 단추를 누르면 그 값이 있는 부품의 조작 카드가 열리고 초점이 그 조절기로 감
- `value-change`: 조절기를 움직이면 조절기 옆의 값, 코드의 숫자, 주석의 초 단위 시간이 함께 바뀜
- `value-behaviour`: 실행하면 바꾼 값대로 동작함
- `value-copy`: "복사"가 지금 보이는 스케치를 클립보드에 넣음
- `value-return-focus`: Esc로 카드를 닫으면 초점이 누른 값 단추로 돌아옴
- `value-persist`: 바꾼 값이 `arduino-lab:values`에 남고 새로 고친 뒤에도 그대로임
- `value-reset`: 조작 카드의 "기본값"이 그 카드에 보이는 값만 되돌림
- `value-part`: 부품을 조작하는 값(브레드보드 보기의 LED 색)은 코드를 바꾸지 않고 3D 부품만 바꿈

## How to get to it (user POV)

- 수업 패널의 스케치에서 테두리 있는 값(예: `delay(200)`의 `200`)을 누릅니다.
- 3D 화면에서 부품 카드나 부품의 점, 부품 자체를 누릅니다(예: "L LED").
- `blink`에서 3D 화면 아래의 "브레드보드"를 눌러 보기를 바꾸고 "LED와 저항" 카드를 누릅니다.

## Driving it with lab.mjs

Preconditions:

- `LAB doctor`가 모두 `✓`이고 프레임 수가 30 이상입니다.
- 새 컨텍스트입니다: `blink`의 켜짐 시간이 200ms, LED 색이 빨강, 보기가 "보드만"입니다.

- **한 번에.** `node .claude/skills/verify-arduino-lab/scripts/lab.mjs drive .claude/skills/verify-arduino-lab/scripts/journeys/part-values.mjs`를 실행합니다. `통과: 16/16`으로 끝납니다.
- **값 단추.** `await page.locator('#code .code-param[data-param="onMs"]').click()`. `#inspector-title`이 `L LED`이고 `document.activeElement.id`가 `card-param-onMs`입니다.
- **조절기.** `await page.keyboard.press('ArrowRight')`를 여섯 번. `output[for="card-param-onMs"]`가 `500 ms`이고 `lab.code()`에 `  delay(500);   // 0.5초 켜진 상태로 기다리기`가 있습니다.
- **저장.** `await lab.stored('arduino-lab:values', (saved) => saved?.blink?.onMs === 500)`이 `blink.onMs`가 500인 값을 돌려줍니다.
- **동작.** `await page.click('#run-from-part')` 뒤 `await lab.watchPins(3000)`. HIGH가 500±70ms 이어집니다(잰 값 500, 500). `#run-from-part`를 다시 눌러 멈춥니다.
- **복사.** `await page.click('#copy-code')` 뒤 `await page.evaluate(() => navigator.clipboard.readText())`. `lab.code().join('\n')`과 같고 `delay(500);`이 들어 있습니다. `proof.save('copied-sketch', …)`.
- **Esc.** `#card-param-onMs`에 초점을 두고 `await page.keyboard.press('Escape')`. `#inspector`가 없어지고 `document.activeElement`가 `.code-param[data-param="onMs"]`입니다.
- **새로 고침.** `await page.reload()`. `lab.code()`에 여전히 `delay(500);` 줄이 있습니다.
- **기본값.** `await lab.inspect('board-led')` 뒤 `await page.click('#reset-part')`. 코드가 `  delay(200);   // 0.2초 켜진 상태로 기다리기`로 돌아옵니다.
- **LED 색.** `await page.click('#view-toggle button[data-view="breadboard"]')`, `lab.snap('led')`로 꺼진 LED를 찍어 두고, `await lab.inspect('led')`, `await page.locator('#inspector [role="radio"]', { hasText: '파랑' }).click()`. `arduino-lab:values`의 `blink.color`가 `blue`이고 코드는 그대로입니다. 실행하고 카드를 닫은 뒤 HIGH일 때 `lab.glow()`의 `count`가 400 이상이고 `b`가 `r`보다 큽니다.

## Gotchas

- 값은 조금 늦게 저장됩니다. 바꾼 직후 `lab.storage()`에는 아직 없습니다. `lab.stored()`로 기다립니다.
- 조절기의 id는 조작 카드에서 `card-param-<key>`입니다. `param-<key>`는 3D 화면을 띄우지 못했을 때 수업 패널에 나오는 조절기의 id입니다.
- 선택(LED 색, 풀어 볼 연결)에는 `card-param-<key>`인 입력이 없습니다. 그 id는 이름표에 붙어 있고, 고르는 것은 그 줄의 `[role="radio"]` 단추입니다.
- 값을 바꾸면 코드의 값 단추가 새로 그려집니다. 바꾸기 전에 잡아 둔 요소 핸들은 쓰지 않고 선택자로 다시 찾습니다.
- 보기를 바꾸면 열려 있던 조작 카드가 닫히고 부품 id가 달라집니다(`blink`의 브레드보드 보기에만 `led`가 있습니다).
- LED를 찍을 때는 카드를 닫고 0.9초 기다립니다. 카드가 열려 있으면 장면이 비켜 서 있어서 꺼진 때의 그림과 자리가 다릅니다.
- 클립보드는 `drive`가 권한을 준 컨텍스트에서만 읽힙니다. 다른 방법으로 띄운 브라우저에서는 `readText()`가 거절됩니다.
