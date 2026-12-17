# 할 일: add-board-tour-sketch

Source spec: SPEC-add-board-tour-sketch.md · 계획: `tasks/plan.md`

작업마다 끝내는 조건: 받아들이는 조건을 모두 확인 → `npm run check` 통과 → 이 파일 체크 → 커밋 하나.

## 작업 1: 끝냄의 조건

**받아들이는 조건:** (모두 `progress.test.ts`)
- [x] `finish: 'run-and-checks'`인 수업은 실행만 하거나 확인만 하면 끝나지 않고, 둘 다 하면 순서와 상관없이 끝남
- [x] 체크를 풀면 끝낸 것이 아니고, 다시 체크하면 실행을 다시 하지 않아도 끝남
- [x] 남은 일이 실행, 확인, 둘 다, 없음으로 나옴
- [x] `finish`가 없는 수업의 규칙은 전과 같음 (있던 테스트를 고치지 않음)

**고칠 파일:** `src/lessons/types.ts`, `src/lib/progress.ts`, `src/lib/progress.test.ts`

## 작업 2: `board`의 스케치와 동작, L LED 카드, 안내 글

**받아들이는 조건:**
- [x] 테스트: 스케치가 있고 `setup()`에서 켜기만 함, 부품 일곱, 실행과 확인을 모두 해야 끝남, 실행하면 `D13`이 한 번 HIGH가 되고 기록이 한 줄, 강조하는 줄이 코드에 있음
- [x] 브라우저: 단추와 Space로 실행하면 L LED가 켜지고 `D13 HIGH`가 보임. 멈추면 꺼짐
- [x] 브라우저: "복사"한 글이 화면의 코드와 같음
- [x] 브라우저: 카드 일곱이 1440 · 900 · 390px에서 겹치지 않음

**고칠 파일:** `src/lessons/start/board.ts`, `src/lessons/lessons.test.ts`

## 작업 3: "확인" 탭의 남은 일 안내

React라서 테스트가 보지 못합니다. 브라우저 스크립트를 먼저 쓰고 고치기 전에 실패하는 것을 봤습니다(2026-12-17, 실패 10개).

**받아들이는 조건:**
- [x] 실행이 남음, 확인이 남음, 둘 다 남음의 세 글이 맞게 나오고 끝내면 사라짐
- [x] 어느 순서로든 둘 다 하면 ✓와 "1/4". 풀면 사라지고, 다시 체크하거나 새로 고쳐도 맞음
- [x] `meet`와 `circuit`에는 안내가 없고 끝냄도 전과 같음
- [x] 낮은 창(1366×768, 1280×600)과 390px에서 안내를 볼 수 있음

**고칠 파일:** `src/components/Checklist.tsx`, `src/app/globals.css`

## 작업 4: 문서와 스크린샷

- [x] `README.md`의 첫 수업과 진도 설명, `AGENTS.md`의 한 줄, `docs/TASKS.md`의 현황
- [x] `docs/screenshots/board-tour/`

## 작업 5: 두 검토에서 나온 것을 고친다 (2026-12-17에 더함)

- [x] 개요의 첫 항목이 실행 안내이고 1440×900의 처음 화면에 보임. 1366×768과 1280×600에서는 요약의 첫 문장이 "L LED" 카드로 이끎
- [x] 390px에서 안내대로("L LED" 카드 → "▶ 실행해서 보기") 하면 보드를 보면서 실행함
- [x] "둘 다 남음"의 안내가 한 번에 읽힘(쉼표, "수업이 끝나요")
- [x] 테스트: LED를 켠 줄을 잠깐 강조해 둠, 확인 항목 id가 그대로임, 원본 없는 스케치는 `board` 하나

## 작업 6: L LED의 점을 뺀다 (2026-12-17에 사용자가 화면을 보고 더함)

**받아들이는 조건:**
- [x] 테스트: 점을 그리지 않는 부분은 L LED 하나, 선이 점의 테두리였을 곳에서 멈춤
- [x] 브라우저: `board`, `meet`, `blink`("보드만")에서 L LED에 점과 고리가 없고, 다른 부품의 점 · 고리 · 선은 그대로임
- [x] 브라우저: LED를 누르거나(마우스, 터치) 카드를 누르면 조작 카드가 열림. "숨김"에서도 Tab으로 닿고 초점 테두리가 보임
- [x] 브라우저: LED의 자리에서 켜진 색과 꺼진 색이 다름

**고칠 파일:** `src/lessons/types.ts`, `src/lessons/board-parts.ts`, `src/lib/callouts.ts`, `src/components/stage/CalloutLayer.tsx`, `src/components/stage/StageOverlay.tsx`, `src/app/globals.css`, 두 테스트

## 확인 지점

- [x] 바뀌면 안 되는 것: 수업 id와 주소, 확인 항목 id, 저장된 값의 모양, 다른 세 수업의 스케치와 끝냄
- [x] 화면만 보는 검토와 코드를 보는 검토가 사소한 것만 남았다고 할 때까지 고침
