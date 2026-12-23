---
name: verify-arduino-lab
description: 아두이노 랩(이 저장소의 Next.js + three.js 수업 앱)을 헤드리스 브라우저로 띄워 사용자처럼 조작하고, 스크린샷과 실행 기록, 저장된 값으로 증거를 남깁니다. 화면이나 수업 동작이 바뀌는 변경을 끝냈다고 말하기 전, "브라우저로 확인", "실제 앱에서 되는지 증명", "verify in the browser"가 필요할 때 씁니다. 단위 테스트(`npm test`)가 보지 못하는 WebGL 화면, 조작 카드, 실행, 진도를 봅니다.
---

# 아두이노 랩을 실제 화면에서 확인하기

이 앱은 백엔드가 없는 웹 앱입니다. 사용자가 만지는 곳은 `/lessons/<id>` 화면 하나이고(수업 넷: `board`, `circuit`, `meet`, `blink`), 상태는 모두 브라우저의 localStorage(`arduino-lab:*`)에 있습니다. `npm test`는 Node에서 돌아서 3D 화면과 React 컴포넌트를 보지 않습니다. 그 부분은 이 스킬로 확인합니다.

모든 명령은 저장소 루트에서 실행합니다. 아래에서 `LAB`은 `node .claude/skills/verify-arduino-lab/scripts/lab.mjs`입니다.

순서는 늘 같습니다: **launch → doctor → drive → stop**. 무엇을 조작할지는 [features/README.md](features/README.md)에서 고릅니다.

## Launch

```bash
node .claude/skills/verify-arduino-lab/scripts/lab.mjs setup
```

```bash
node .claude/skills/verify-arduino-lab/scripts/lab.mjs launch
```

- `setup`은 기계마다 한 번입니다. `playwright-core@1.61.0`을 프로젝트 밖(`~/.cache/verify-arduino-lab`)에 깝니다. `package.json`에는 넣지 않습니다. 짝이 맞는 Chromium(`chromium-1228`)이 Playwright 캐시에 없으면 알려 주고, `setup --browser`가 내려받습니다(150MB쯤).
- `launch`는 저장소의 개발 명령 `npm run dev`를 띄우고, `/lessons/board`가 200으로 "보드 알아보기"를 돌려줄 때까지 기다립니다. 주소는 출력과 `.verify/arduino-lab/server.json`에 있습니다(3000번이 비어 있으면 `http://localhost:3000`, 아니면 Next가 고른 다음 포트). 서버 기록은 `.verify/arduino-lab/server.log`입니다.
- 이 체크아웃에는 `next dev`가 하나만 뜹니다(Next 16의 잠금 파일 `.next/dev/lock`). 이미 떠 있으면 `launch`는 그 서버를 빌려 쓰고, `stop`에서도 끄지 않습니다. 사용자가 띄운 서버일 수 있습니다.
- 준비할 데이터는 없습니다. 마이그레이션도 시드도 없습니다. `drive`는 실행할 때마다 localStorage가 빈 새 브라우저 컨텍스트에서 시작합니다. 그래서 서버를 빌려 써도 사용자의 진도와 값은 건드리지 않습니다.
- 개발 서버는 작업 폴더를 그대로 보여 줍니다. 확인하려는 변경이 저장돼 있으면 됩니다. 다시 띄울 필요는 없습니다.
- 다른 체크아웃(worktree)에서는 그 체크아웃의 서버가 따로 뜹니다. 두 체크아웃을 나란히 돌려도 됩니다.

## Doctor

```bash
node .claude/skills/verify-arduino-lab/scripts/lab.mjs doctor
```

읽기만 합니다. 무언가 이상해 보이면 먼저 실행합니다. 한 줄이라도 `✗`면 그 서버를 조작하지 않습니다.

- 의존성이 깔려 있는지
- 이 체크아웃의 개발 서버가 살아 있는지(`.next/dev/lock`의 pid와 주소), `launch`가 적어 둔 서버와 같은지
- `/lessons/board`가 200이고 수업 제목이 있는지
- 서버가 보여 주는 코드: `HEAD`와 커밋하지 않은 파일 수
- playwright-core와 Chromium이 있는지, 3D 화면(WebGL)이 뜨는지
- 프레임 수가 30 이상인지. 그보다 낮으면 깜빡임 박자 같은 시간 확인을 믿지 않습니다.

## Drive

여정(journey) 파일 하나가 사용자 한 사람의 길입니다. 기능마다 하나씩 `scripts/journeys/`에 있습니다.

```bash
node .claude/skills/verify-arduino-lab/scripts/lab.mjs drive .claude/skills/verify-arduino-lab/scripts/journeys/run-sketch.mjs
```

여정은 `{ page, lab, proof }`를 받는 함수를 `export default`합니다. `page`는 Playwright의 `Page`입니다. 변경이 지나는 길이 지도에 없으면 여정을 새로 쓰고, 지도에도 그 길을 적습니다.

```js
// scripts/journeys/<이름>.mjs
export default async function ({ page, lab, proof }) {
  await lab.open('blink');                      // /lessons/blink를 열고 부품 카드가 놓일 때까지 기다려요.
  await page.click('#run-sketch');              // 사용자가 누르는 것을 눌러요.
  await page.waitForSelector('#serial-status[data-state="running"]');
  proof.check('실행 중', (await lab.runState()) === 'running');
  await proof.shot('running');                  // 증거 폴더에 running.png
}
```

`lab`이 주는 것(모두 화면을 읽거나 사용자가 하는 조작입니다):

| 부르는 법 | 하는 일 |
|---|---|
| `lab.open(id)` | 수업을 열고 `#scene`과 `.callout.is-placed`가 생긴 뒤 0.6초 기다림 |
| `lab.runState()` | `#serial-status`의 `data-state`: `idle`, `uploading`, `running` |
| `lab.serial()` | 실행 기록의 줄들 |
| `lab.pins()` | 핀 표시의 글. 실행 중이면 `D13HIGH` 같은 글, 멈춰 있으면 빈 글 |
| `lab.watchPins(ms)` | `ms` 동안 핀 표시가 바뀐 때: `[{ at, text }]` |
| `lab.code()` | 지금 보이는 스케치의 줄들(`#code .line`의 `data-text`) |
| `lab.storage()` | `arduino-lab:*` 전부 |
| `lab.stored(key, test)` | 저장된 값이 `test`를 만족할 때까지(3초) 기다렸다 돌려줌. 실험 값은 늦게 저장됨 |
| `lab.inspect(partId)` | 부품 카드를 눌러 조작 카드(`#inspector`)를 엶 |
| `lab.tags()` | 점퍼선에 보이는 신호 꼬리표의 글: `["5 V", "GND"]` |
| `lab.snap(partId)` / `lab.glow(a, b)` | 부품 둘레를 찍어 두고, 두 장 사이에 생긴 불빛을 셈: `{ count, r, g, b }` |
| `lab.fps()` | 1초 동안의 프레임 수 |

`proof`: `check(이름, 참거짓, 덧붙일 값)`, `shot(이름, 선택자?)`, `save(이름, 글이나 값)`, `note(이름, 값)`, `allowConsole(글)`.

손잡이는 id와 data 속성을 씁니다. 좌표와 Tab 순서는 쓰지 않습니다.

| 무엇 | 손잡이 |
|---|---|
| 수업 제목, 묶음 | `#lesson-title`, `#lesson-kicker` |
| 개요/확인 탭, 확인 항목, 남은 일 | `#tab-overview`, `#tab-checks`, `#lesson-checks input[type="checkbox"]`, `#checks-left` |
| 실행, 복사 | `#run-sketch`, `#copy-code` |
| 코드의 줄, 실행 줄, 값 단추 | `#code .line[data-text]`, `#code .line.is-active`, `#code .code-param[data-param="<key>"]` |
| 실행 기록, 실행 상태 | `#serial-lines`, `#serial-status[data-state]` |
| 핀 표시 | `#pin-readout li` |
| 부품 카드, 부품의 점 | `.callout[data-id="<부품 id>"]`, `.hotspot[data-id="<부품 id>"]` |
| 조작 카드 | `#inspector`, `#inspector-title`, `#close-inspector`, `#zoom-part`, `#reset-part`, `#run-from-part`, `#to-board` |
| 조작 카드의 값 | `#part-params .param-row[data-param="<key>"]`, 슬라이더와 켜기/끄기는 `#card-param-<key>`, 선택은 그 줄의 `[role="radio"]` |
| 보기, 이름표, 전류 흐름, 시점 | `#view-toggle button[data-view="module\|breadboard"]`, `#labels-toggle [data-labels="parts\|wires\|off"]`, `#flow-toggle`, `#reset-view` |
| 작은 부품 | `#small-parts-toggle`, `#small-parts-fold`, `#small-parts-list button[data-kind]` |
| 수업 옮기기, 진도 | `#prev-lesson`, `#next-lesson`, `#lesson-list a[href="/lessons/<id>"]`, `#progress-text` |
| 접기 | `#toggle-nav`, `#toggle-panel` |
| 3D 화면, WebGL 실패 안내 | `#scene`, `.stage-error` |

부품 id는 수업마다 다릅니다. `board`와 `meet`은 `board-usb`, `board-mcu`, `board-digital`, `board-jack`, `board-power`, `board-analog`, `board-led`(`meet`에는 `board-reset`도), `circuit`은 `board`, `breadboard`, `lamp`, `blink`는 `board`, `board-led`(브레드보드 보기에서는 `board`, `breadboard`, `led`)입니다.

`drive`의 옵션: `--out <폴더>`(증거 폴더), `--viewport 390x844`(기본 `1440x900`. 1100px 이하면 좁은 배치), `--headed`(창을 띄워 봄), `--base-url <주소>`(`launch`가 띄운 서버가 아닌 곳. 예: `npm run build` 뒤 `npx next start -p 3100`으로 띄운 배포용 빌드).

## Evidence

`drive`는 `.verify/arduino-lab/evidence/<UTC 날짜-시각>-<여정>/`에 남깁니다(`.gitignore`에 있습니다).

- `report.json`: 확인마다의 이름과 통과 여부, 덧붙인 값, 콘솔 오류, 조작한 주소, `HEAD`
- `proof.shot()`의 스크린샷, `proof.save()`의 글과 값. 여정이 중간에 죽으면 `crash.png`

`drive`는 확인이 하나라도 틀리거나 콘솔 오류가 있으면 0이 아닌 값으로 끝납니다. `favicon.ico`의 404만 빼고 셉니다(앱에 아이콘 파일이 없어서 늘 납니다).

증거의 기준입니다.

- 사용자가 가는 길로 갑니다. 단추를 누르고 키를 누릅니다. localStorage를 직접 쓰거나 React 상태를 건드려 상태를 만들지 않습니다.
- 조작과 결과를 함께 남깁니다. 마지막 화면만 찍지 않습니다. 실행이면 누르기 전, 실행 중, 멈춘 뒤를 봅니다.
- 화면에 보이는 것과 함께 뒤에 남는 것도 봅니다: `arduino-lab:values`(값), `arduino-lab:done`(실행해 본 수업), `arduino-lab:checks`(확인), `arduino-lab:view`, `arduino-lab:labels`, `arduino-lab:flow`, `arduino-lab:layout`. 새로 고친 뒤에도 남는지 봅니다.
- LED가 켜졌는지는 3D 그림에만 있습니다. 같은 시점에서 켜기 전과 뒤를 `lab.snap()`으로 찍어 `lab.glow()`로 견줍니다. DOM의 핀 표시만으로 "켜졌다"고 하지 않습니다.
- 시간은 `lab.watchPins()`로 잽니다. 한 프레임(16ms쯤)의 오차가 있어서 ±70ms로 견줍니다.
- 흉내 낸 것은 없습니다. 이 앱에는 바깥 시스템이 없어서 가짜로 바꿀 것도 없습니다.

## Cleanup

```bash
node .claude/skills/verify-arduino-lab/scripts/lab.mjs stop
```

`launch`가 띄운 서버만 끕니다(띄울 때 적어 둔 프로세스 묶음에만 신호를 보냅니다). 빌려 쓴 서버는 그대로 둡니다. 이름으로 프로세스를 죽이지 않습니다. 증거 폴더와 `server.log`는 남습니다. 브라우저는 `drive`가 끝날 때마다 닫힙니다.

## Helpers

- `scripts/lab.mjs`: 위의 다섯 명령(`setup`, `launch`, `doctor`, `drive`, `stop`). 인자 없이 부르면 쓰는 법을 보여 줍니다.
- `scripts/journeys/*.mjs`: 기능 지도의 기능마다 하나. `LAB drive <파일>`로 실행합니다.

## 알아 둘 것

- 데스크톱 앱의 내장 브라우저로도 볼 수 있지만, 그 창이 가려져 있으면 `requestAnimationFrame`이 1초에 한 번쯤만 돕니다. 깜빡임과 움직임은 이 스킬의 헤드리스 브라우저로 봅니다(`doctor`가 프레임 수를 잽니다. 2026-12-23에 118 fps).
- 조작 카드가 열려 있는 동안 장면은 카드에 가리지 않게 비켜 섭니다. LED를 찍기 전에는 카드를 닫고(Esc) 0.9초 기다립니다. 1440×900에서 `circuit`의 "UNO 보드" 카드를 열면 LED가 3D 화면의 오른쪽 끝(수업 패널을 접는 단추 뒤)에 걸립니다.
- 실험 값은 바꾼 뒤 조금 있다가 저장됩니다. `lab.storage()`로 바로 읽지 말고 `lab.stored()`를 씁니다.
- 신호 꼬리표는 0.25초마다 자리를 다시 잡습니다. 값을 바꾼 뒤 0.7초쯤 기다렸다 `lab.tags()`를 읽습니다.
- Space와 방향키는 단추나 슬라이더에 초점이 있으면 그쪽이 먼저 받습니다. 단축키를 확인하려면 3D 화면의 빈 곳(`#scene`의 왼쪽 위 구석)을 먼저 누릅니다.
- 왼쪽 아래의 둥근 "N"은 Next 개발 서버의 표시입니다. 앱의 것이 아닙니다.
- 헤드리스에서 WebGL을 그리는 실행 옵션은 macOS(`--use-angle=metal`)에서만 확인했습니다. 리눅스용 옵션(`swiftshader`)은 `lab.mjs`에 적어만 두었고 돌려 보지 않았습니다.
- 손가락(터치)과 WebKit(iOS Safari)은 이 스킬이 보지 않습니다.

## 지도를 맞게 유지하기

기능이 바뀌면 `features/`의 그 파일과 여정을 함께 고칩니다. 지도가 코드와 어긋났는지 훑어볼 때는 `/pstack:maintain-verification-skill`을 씁니다.
