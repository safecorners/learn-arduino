# 확인 항목과 진도

수업마다 "확인" 탭에 직접 해 보고 체크하는 항목이 있고, 위쪽 바에 끝낸 수업의 수(`1/4`)가 나옵니다. 스케치가 있는 수업은 한 번 실행하면, 스케치가 없는 수업은 확인 항목을 모두 체크하면 끝납니다. `board`만 둘 다 해야 끝납니다. 체크와 진도는 브라우저에 남습니다. 수업은 위쪽 바, 목록, `[` `]`로 옮기고, 없는 수업의 주소는 안내 화면을 보여 줍니다.

## Sub-features

- `progress-root`: `/`가 첫 수업 `/lessons/board`로 감
- `progress-remaining`: "확인" 탭이 끝내려면 남은 일을 한 줄로 알려 주고, 다 하면 "수업을 끝냈어요."
- `progress-run-and-checks`: `board`는 확인만으로도 실행만으로도 끝나지 않고 둘 다 해야 끝남
- `progress-checks-only`: 스케치가 없는 `circuit`은 확인 항목을 모두 체크하면 끝나고, 하나를 풀면 진도가 다시 내려감
- `progress-persist`: 체크와 진도가 새로 고친 뒤에도 남음(`arduino-lab:done`, `arduino-lab:checks`)
- `nav-step`: 위쪽 바의 "이전", "다음"과 `[` `]`로 수업을 옮기고, 마지막 수업에서는 "다음"이 흐려짐
- `nav-list`: 수업 목록에서 고른 수업이 지금 수업으로 표시됨
- `nav-not-found`: 없는 수업의 주소는 404와 "찾는 수업이 없어요." 안내, 수업 넷의 링크

## How to get to it (user POV)

- 앱의 `/`를 엽니다.
- 수업 패널의 "확인" 탭을 누르고 항목에 체크합니다.
- 스케치의 "▶ 실행"을 누릅니다.
- 위쪽 바의 "이전", "다음"을 누르거나 `[` `]`를 누르거나 왼쪽 수업 목록에서 수업을 누릅니다.
- 주소 창에 내려 둔 수업의 주소(`/lessons/knob`)를 넣습니다.

## Driving it with lab.mjs

Preconditions:

- `LAB doctor`가 모두 `✓`입니다.
- 새 컨텍스트입니다: 진도가 `0/4`이고 체크한 항목이 없습니다.

- **한 번에.** `node .claude/skills/verify-arduino-lab/scripts/lab.mjs drive .claude/skills/verify-arduino-lab/scripts/journeys/progress.mjs`를 실행합니다. `통과: 19/19`로 끝납니다.
- **첫 화면.** `await page.goto(lab.baseUrl + '/')`. 주소가 `/lessons/board`가 되고 `#progress-text`가 `0/4`입니다.
- **남은 일.** `await page.click('#tab-checks')`. `#checks-left`가 `스케치를 실행하고, 아래에 모두 체크하면 수업이 끝나요.`입니다.
- **체크.** `#lesson-checks input[type="checkbox"]` 둘을 `check()`. `#tab-checks`의 글에 `2/2`가 있고, `#progress-text`는 아직 `0/4`, `#checks-left`는 `스케치를 한 번 실행하면 수업이 끝나요.`입니다.
- **실행.** `await page.click('#run-sketch')` 뒤 `running`을 기다립니다. `#checks-left`가 `수업을 끝냈어요.`이고 `#progress-text`가 `1/4`입니다. `proof.shot('1-board-finished')`.
- **새로 고침.** `await page.reload()` 뒤 `#tab-checks`를 누릅니다. 두 칸이 체크돼 있고 `1/4`입니다. `arduino-lab:done`에 `board`, `arduino-lab:checks`의 `board`에 항목 둘이 있습니다.
- **다음.** `await page.click('#next-lesson')`. 주소가 `/lessons/circuit`이고 `#lesson-title`에 `전기가 흐르는 길 만들기`가 있습니다.
- **확인만으로 끝.** `circuit`의 확인 항목 둘을 체크하면 `2/4`, 하나를 `uncheck()`하면 `1/4`입니다.
- **단축키.** `#scene`의 빈 곳을 누른 뒤 `await page.keyboard.press(']')`로 `/lessons/meet`, `'['`로 `/lessons/circuit`.
- **목록.** `await page.click('#lesson-list a[href="/lessons/blink"]')`. `#lesson-list a[aria-current="page"]`의 `href`가 `/lessons/blink`이고 `#next-lesson`의 `aria-disabled`가 `true`입니다.
- **없는 주소.** `proof.allowConsole('/lessons/knob')` 뒤 `await page.goto(lab.baseUrl + '/lessons/knob')`. 응답이 404이고 `#not-found-title`에 `찾는 수업이 없어요`, `/lessons/`로 시작하는 링크가 넷입니다. `proof.shot('2-not-found')`.

## Gotchas

- `#checks-left`는 "확인" 탭을 눌러야 화면에 있습니다. "개요" 탭에서는 요소가 없습니다.
- 수업을 옮기거나 새로 고치면 탭이 "개요"로 돌아갑니다. 확인 항목을 다시 읽으려면 `#tab-checks`를 다시 누릅니다.
- 진도는 실행이 시작된 때(업로드 뒤)에 오릅니다. `#run-sketch`를 누른 직후에는 아직 오르지 않습니다.
- `[` `]`는 글을 쓰는 칸에 초점이 있으면 듣지 않습니다. 체크 칸을 누른 뒤라면 3D 화면의 빈 곳을 먼저 누릅니다.
- 없는 주소를 열면 브라우저 콘솔에 404 오류가 한 줄 납니다. 일부러 낸 것이므로 `proof.allowConsole()`로 알려 둡니다. 알리지 않으면 `drive`가 콘솔 오류로 실패합니다.
- 3D 화면을 띄우지 못한 브라우저에서는 실행할 수 없어서 네 수업 모두 확인만으로 끝납니다. 이 지도의 여정은 WebGL이 뜨는 브라우저만 봅니다.
