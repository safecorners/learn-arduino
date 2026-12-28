# 할 일: remove-comments

Source spec: SPEC-remove-comments.md · 계획: `tasks/plan.md`

작업마다 끝내는 조건: 받아들이는 조건을 모두 확인 → `npm run check` 통과 → 이 파일 체크.

## 작업 1: 기준선

- [x] `npm run check` 통과(테스트 544개), 빌드 산출물 89개의 해시를 적어 둠
- [x] 범위 안의 파일 114개마다 지문(문법 트리와 옮겨진 JS, CSS는 줄인 CSS)을 떠 둠

## 작업 2: 걷어내기

**받아들이는 조건:**
- [x] `scripts/comments.mjs`가 주석 묶음 1,371곳을 찾고, 스케치 템플릿 · 정규식 · JSX 글자 안의 `//`는 찾지 않음
- [x] `--strip` 뒤 `node scripts/comments.mjs`가 0으로 끝남
- [x] 파일 114개의 지문이 걷어내기 전과 같음. 문자 하나를 바꾸면 지문이 달라지는 것도 확인함
- [x] 프로덕션 빌드의 `.next/static` JS · CSS 14개가 바이트까지 같음. 서버 쪽 JS는 45개 가운데 44개가 같고, 다른 하나는 빌드 id가 적힌 목록 파일임
- [x] `src/comments.test.ts` 통과, `npm run check` 통과

## 작업 3: 이름과 구조로 옮기기

방법과 울타리는 `tasks/plan.md`의 "2단계 작업 방법"에 있습니다.

- [x] `src/circuit` (먼저 해 보는 폴더). 주석 묶음 138곳 가운데 82곳은 할 일이 없었고, 이름 28, 상수 6, 함수 1, 테스트 제목 7, 타입 6, 자리를 못 찾은 것 8
- [x] `src/scene` (셰이더 안의 주석 포함). 288곳: 할 일 없음 153, 이름 86, 상수 10, 테스트 제목 23, 타입 2, 자리 없음 14
- [x] `src/lib`. 261곳: 할 일 없음 131, 이름 62, 테스트 제목 26, 상수 17, 타입 8, 자리 없음 17. 이름표 배치는 옛 코드와 새 코드를 무작위 장면 3,000개(6,000번 실행)로 견줘 다른 결과가 없음
- [x] `src/components/stage`. 202곳: 할 일 없음 108, 이름 72, 자리 없음 22
- [x] `src/components`(나머지)와 `src/app`. TS · TSX 136곳: 할 일 없음 73, 이름 46, 타입 1, 자리 없음 16. CSS 83곳: 할 일 없음 44, 자리 없음 39
- [x] `src/lessons`와 `src/sim`. 160곳: 할 일 없음 95, 이름 20, 상수 3, 테스트 제목 20, 타입 10, 자리 없음 12
- [x] 확인 스킬의 스크립트, `scripts`, 설정 파일. 105곳: 할 일 없음 59, 이름 26, 상수 14, 타입 2, 자리 없음 4. 생성 스크립트 둘의 산출물이 그대로이고 시간 검사 `4 passed`
- [x] 폴더를 넘는 이름, 두 파일이 맞춰야 하는 값의 테스트, 바깥 제약 때문에 이상해 보이는 코드의 이름. 파일 28개. 새 테스트 둘(`src/app/theme.test.ts`: 점을 누르는 반지름 = `.hotspot` 너비의 절반, `PAPER.center` · `PAPER.edge` = `--paper` · `--paper-edge`)

## 작업 4: 합쳐서 확인

- [x] `npm run check` 통과(테스트 552개, 파일 26개)
- [x] 값 견주기(`bf36b6f` 대비): 테스트와 셰이더 문자열 밖에서 새로 생긴 값은 `circuit/assemble.ts`의 `true` 하나(`showPower(true)`). 나머지 차이는 겹친 값을 상수 하나로 모은 것
- [x] 브라우저: `verify-arduino-lab`의 여정 넷, 확인 76개 통과. 최종 코드에서 두 번 돌려 두 번 다 통과
- [x] 스크린샷: 실행마다 달라서 `bf36b6f`와 최종 코드를 나란히 세 번씩 돌려 견줌. 두 코드 사이의 차이가 같은 코드끼리의 차이와 같은 크기(스펙의 "스크린샷 견주기")
- [x] 스케치 시간 검사 `4 passed`

## 작업 5: 문서와 커밋

- [x] `AGENTS.md`: 주석 규칙, 스크립트 목록
- [x] `README.md`: 스크립트 목록, 바뀐 이름 둘(`selectable`, `noteTarget`)
- [x] `docs/TASKS.md`: 변경 순서 표
- [x] 스펙에 확인한 것, 주석이 틀렸던 곳, 이름으로 옮기지 못한 것을 적음
- [x] 커밋. 그 뒤 요청을 받아 푸시하고 [#36](https://github.com/safecorners/learn-arduino/pull/36)으로 스쿼시 머지함(2026-12-28, `858fec7`)

## 스펙에 없어서 정한 것

- 주석 검사를 lint가 아니라 테스트(`src/comments.test.ts`)로 둠. 이 저장소에는 lint가 없고 `npm run check`가 테스트를 돌림.
- `AGENTS.md`의 "코드 주석은 한국어 해요체" 규칙을 "코드에 주석을 쓰지 않습니다"로 바꿈.
- `@ts-expect-error` 같은 컴파일러 지시문과 스케치 템플릿 안의 주석은 주석으로 세지 않음.
- 수업을 선언하는 낱말(`lessons/types.ts`, `circuit/types.ts`의 필드, 장치 옵션)과 태그 `all-lessons-2026-12-11`의 수업이 쓰는 이름은 바꾸지 않음. 그래서 `finish`와 `spotAt`은 그대로 둠.
- 폴더를 넘는 이름은 바꿈: `Selectable` → `Pointable`, `.select` → `.selectable`, `Inspecting.at` → `pickedKind`, `focus({ most })` → `maxZoom`, `Steer.x/y` → `panX/panY`, `CalloutArea.avoid/shun` → `wireSpotsToAvoid/partShapesToAvoid`.
- 테스트가 CSS와 견줄 수 있게 `scene/stage.ts`의 `PAPER`를 내보냄.
- 저장소 `doneLessons`의 이름을 `savedStartedLessons`로 바꿈. 저장 키(`arduino-lab:done`)는 그대로임.
- 옛 `SPEC-*.md`와 `docs/TASKS.md`의 지난 기록에 남은 옛 이름(`setSelectables()`, `YELLOW`)은 기록이라 고치지 않음.
- 작업자가 만든 커밋의 `Co-Authored-By`는 그 작업자의 모델 그대로 둠.
