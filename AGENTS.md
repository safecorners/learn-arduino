# 아두이노 랩

3D 보드 위에서 아두이노 스케치를 실행해 보는 수업 앱입니다. `10days-arduino`(1~9일차 수업, 부품 도감)를 이 앱으로 옮기고 있습니다.
스택: Next.js 16 App Router(정적 생성, 백엔드 없음), React 19, three.js, TypeScript strict, vitest.

## 명령

- 커밋 전: `npm run check` (타입 검사 → 테스트 → 빌드). 따로 돌릴 때는 `npm run typecheck`, `npm test`, `npm run build`.
- 개발 서버: `npm run dev`
- 테스트는 Node에서 돌고 `src/**/*.test.ts`만 봅니다. WebGL과 React 컴포넌트는 테스트가 보지 않습니다.

## 구조

- `src/app/`: Next.js 라우트. `/lessons` 레이아웃(화면 틀)과 `/lessons/[id]` 페이지.
- `src/components/`: React 컴포넌트. `stage/`는 3D 화면 위에 겹친 카드와 말풍선.
- `src/lessons/`: 수업 묶음(`start/`, `day1/`)과 수업의 글, 값, 코드 템플릿, 동작.
- `src/circuit/`: 회로 선언. 장치(`devices/`), 배선 계획, 회로 검사, 실행, 3D 조립.
- `src/sim/`: 실행 상태 머신, 가상 시계, 스케치를 옮겨 쓰는 도우미.
- `src/scene/`: three.js 장면. 보드, 부품, 카메라, 가리키기.
- `src/lib/`: 화면과 수업을 잇는 함수와 작은 저장소(진도, 카드 자리, 단축키, localStorage).
- `scripts/`: 생성 스크립트 둘과 주석 검사(`comments.mjs`). `vendor/arduino-uno-r3/`: 보드 설계 파일(CC BY-SA 4.0).
- `docs/10days-arduino/`: 원본 수업 문서. `docs/TASKS.md`: 작업 현황과 순서.
- `src/scene`, `src/sim`, `src/lessons`, `src/circuit`은 React를 import하지 않습니다.
- React를 쓰는 곳은 `components`, `app`, 그리고 `lib`의 `store.ts`와 `persist.ts`뿐입니다.
- 지금 코드의 방향은 `app` → `components` → 나머지입니다. `components`를 import하는 곳은 `app`뿐이고, `scene`은 `src`의 다른 폴더를 import하지 않습니다.

## 지켜야 할 것

**항상**
- 화면에 보이는 글과 테스트 제목은 한국어 해요체로 씁니다.
- 코드에 주석을 쓰지 않습니다. 설명은 이름, 타입, 테스트 제목에 담습니다. 테스트가 확인하고, `node scripts/comments.mjs`가 남은 주석을 보여 줍니다. 스케치 템플릿 안의 주석은 원본의 글자라서 그대로 둡니다.
- 스케치는 원본(`docs/10days-arduino/`) 그대로 옮깁니다. 기본값을 채운 코드가 원본 `.ino`와 글자 하나까지 같아야 하고, 테스트가 이것을 확인합니다.
- 원본에 없는 단계인 `board`(보드 알아보기)만 새로 쓴 스케치를 갖습니다.
- "복사" 버튼은 실제 보드에 올릴 수 있는 스케치를 줍니다.
- 전선 색은 5V가 빨강, GND가 검정입니다. 3D 길이 단위는 mm입니다.
- 화면이 바뀌는 변경은 브라우저로 확인합니다.

**먼저 묻기**
- 푸시, PR, 머지. 요청이 있을 때만 합니다.
- 다음 일차로 넘어가기. 일차 하나를 넣으면 멈추고 확인받습니다.

**절대 안 함**
- 시뮬레이터가 C 코드를 해석하게 만들지 않습니다. 수업마다 동작을 직접 작성합니다.
- 수업 id(`board`, `circuit`, `meet`, `blink`), 주소(`/lessons/<id>`), localStorage 키(`arduino-lab:*`)를 바꾸지 않습니다. 되살리는 수업은 예전 id(`knob`, `servo` 등)를 그대로 씁니다.
- 보드 그림에 Arduino 상표(이름 표기, 로고)를 넣지 않습니다. 보드 로고는 "CodingLabs / UNO"입니다.
- 교사용 자료와 학생 평가 기록은 옮기지 않습니다.
- `docs/10days-arduino/`는 원본을 그대로 복사한 것이라 고치지 않습니다.

## 틀리기 쉬운 것

- 수업이 넷(시작하기와 1일차)뿐인 것은 의도입니다. 2~9일차는 내렸고 하나씩 다시 넣습니다. 일차를 되살릴 때는 태그 `all-lessons-2026-12-11`에서 그 일차의 수업, 기능, 테스트를 꺼냅니다.
- 수업을 만드는 방식이 둘(`circuitLesson`, `SceneLesson`)입니다. 새 수업은 회로를 선언하는 `circuitLesson`으로 만듭니다.
- `src/scene/uno-layout.json`과 `src/lessons/__fixtures__/sketches/`는 스크립트가 만든 파일입니다. `node scripts/extract-board.mjs`, `node scripts/sync-sketches.mjs <일차>`로 다시 만듭니다.
- 값은 부품의 조작 카드에서만 바꿉니다. 수업 패널의 "스케치 값" 묶음은 3D 화면을 띄우지 못했을 때만 나오는 자리라서 지우지 않습니다. 새 값에는 `on`이나 `pair`로 그 화면에 있는 부품을 적습니다(테스트가 확인합니다).
- 구조의 자세한 설명과 수업을 추가하는 순서는 `README.md`에 있습니다.

## 작업 방식

- 새 변경은 OpenSpec으로 만들지 않습니다. 변경마다 루트에 `SPEC-<변경>.md` 하나를 쓰고, 계획과 할 일은 `tasks/plan.md`와 `tasks/todo.md`에 둡니다.
- 예전 OpenSpec 문서(제안서, 스펙, 설정)는 태그 `openspec-final-2026-12-13`에 있습니다.
- 진행 현황과 순서는 `docs/TASKS.md`에 있습니다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
