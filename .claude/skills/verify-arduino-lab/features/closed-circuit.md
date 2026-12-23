# 닫힌 회로

`circuit` 수업("전기가 흐르는 길 만들기")은 코드 없이 LED를 켭니다. "UNO 보드"의 조작 카드에서 USB 전원을 켜면 LED가 켜지고 점퍼선에 `5 V`와 `GND` 꼬리표와 흐르는 구슬이 생깁니다. 선을 하나 빼면 LED가 꺼지고 꽂힌 선의 꼬리표만 남습니다. 같은 회로를 브레드보드(낱개 LED와 저항)와 모듈(신호등 모듈) 두 보기로 봅니다.

## Sub-features

- `circuit-no-sketch`: 스케치가 없는 수업이라 실행 단추와 실행 기록이 없음
- `circuit-power`: USB 전원을 켜면 LED가 켜지고 두 선에 `5 V`, `GND` 꼬리표가 붙음. 끄면 꺼지고 꼬리표가 없어짐
- `circuit-cut`: "풀어 볼 연결"에서 5V 선이나 GND 선을 빼면 LED가 꺼지고, 뺀 선의 꼬리표만 없어지고, 안내 글이 바뀜. "모두 연결"로 돌아오면 다시 켜짐
- `circuit-flow-toggle`: 도구 막대의 "전류 흐름" 단추와 `F`로 구슬과 꼬리표를 켜고 끔. LED는 그대로이고 고른 것이 남음
- `circuit-views`: "모듈"과 "브레드보드" 보기를 바꿔도 전원과 연결은 그대로이고, 고른 보기가 남음

## How to get to it (user POV)

- `/lessons/circuit`을 엽니다. 수업 목록의 "전기가 흐르는 길 만들기"나 위쪽 바의 "다음"으로도 갑니다.
- 3D 화면에서 "UNO 보드" 카드를 눌러 조작 카드를 열고 "USB 전원"과 "풀어 볼 연결"을 바꿉니다.
- 3D 화면 아래 도구 막대의 "모듈", "브레드보드", "전류 흐름"을 누르거나 `F`를 누릅니다.

## Driving it with lab.mjs

Preconditions:

- `LAB doctor`가 모두 `✓`입니다.
- 새 컨텍스트입니다: USB 전원이 꺼져 있고, 선이 모두 꽂혀 있고, 보기가 "브레드보드", 전류 흐름이 켜져 있습니다.

- **한 번에.** `node .claude/skills/verify-arduino-lab/scripts/lab.mjs drive .claude/skills/verify-arduino-lab/scripts/journeys/closed-circuit.mjs`를 실행합니다. `통과: 20/20`으로 끝납니다.
- **열기.** `await lab.open('circuit')`. `#run-sketch`가 없고 `lab.tags()`가 `[]`입니다. `lab.snap('lamp')`로 꺼진 LED를 찍어 둡니다.
- **전원 켜기.** `await lab.inspect('board')` 뒤 `await page.locator('#inspector label.switch', { hasText: 'USB 전원' }).click()`. `arduino-lab:values`의 `circuit.power`가 `true`입니다.
- **보기.** `await page.keyboard.press('Escape')`로 카드를 닫고 0.9초 뒤, `lab.tags()`가 `["5 V", "GND"]`이고 `lab.glow(꺼진 것, await lab.snap('lamp')).count`가 400 이상입니다(잰 값 1000쯤). `proof.shot('2-power-on')`.
- **GND 선 빼기.** `await lab.inspect('board')` 뒤 `await page.locator('#inspector [role="radio"]', { hasText: 'GND 선 빼기' }).click()`. `#inspector .param-note`에 `돌아갈 길이 없어서`가 있습니다. 카드를 닫으면 `lab.tags()`가 `["5 V"]`이고 `glow().count`가 200 이하입니다.
- **5V 선 빼기.** 같은 방법으로 `5V 선 빼기`. `lab.tags()`가 `["GND"]`이고 `glow().count`가 200 이하입니다.
- **모두 연결.** `모두 연결`. `lab.tags()`가 `["5 V", "GND"]`이고 `glow().count`가 400 이상입니다.
- **전류 흐름.** `await page.click('#flow-toggle')`. `aria-pressed`가 `false`, `lab.tags()`가 `[]`, `arduino-lab:flow`가 `false`이고 LED의 `glow().count`는 여전히 400 이상입니다. `#scene`의 빈 곳을 누르고 `await page.keyboard.press('f')`를 하면 `aria-pressed`가 `true`로 돌아오고 꼬리표가 다시 둘입니다.
- **모듈 보기.** `await page.click('#view-toggle button[data-view="module"]')`. `arduino-lab:view`가 `module`이고 꼬리표가 둘입니다. 전원을 끄고 `lab.snap('lamp')`를 다시 찍어 둔 뒤 전원을 켜면 `glow().count`가 400 이상입니다. `proof.shot('4-module-view')`.

## Gotchas

- "UNO 보드" 조작 카드가 열려 있으면 장면이 오른쪽으로 비켜 서서, 1440×900에서는 LED가 3D 화면의 오른쪽 끝(수업 패널을 접는 단추 뒤)에 걸립니다. LED와 꼬리표는 카드를 닫고 0.9초 뒤에 봅니다.
- `.signal-tag` 요소는 선마다 늘 있습니다. 보이는 꼬리표는 글이 있고 `is-placed`인 것뿐입니다. `data-tag`는 모양의 이름(`power`, `ground`, `high`, `low`)이지 글이 아닙니다.
- 뺀 선은 3D 화면에서 사라집니다. 그 자리의 그림이 달라지므로 `glow()`의 수가 0이 아니라 100쯤 나올 수 있습니다. 켜진 것(1000쯤)과는 멀리 떨어져 있습니다.
- 보기를 바꾸면 시점과 부품이 달라집니다. 앞의 보기에서 찍어 둔 그림과 견주지 않고, 그 보기에서 꺼진 모습을 다시 찍습니다.
- 꼬리표가 놓일 자리가 없으면 글이 있어도 숨습니다. 좁은 화면에서 `lab.tags()`가 비어 있으면 자리가 없는 것인지 먼저 봅니다.
- `F`는 점퍼선이 있는 화면에서만 듣습니다. `board`와 `meet`, `blink`의 "보드만" 보기에는 "전류 흐름" 단추가 없습니다.
