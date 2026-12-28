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
- [ ] `src/scene` (셰이더 안의 주석 포함)
- [ ] `src/lib`
- [ ] `src/components/stage`
- [ ] `src/components`(나머지)와 `src/app`
- [ ] `src/lessons`와 `src/sim`
- [ ] 확인 스킬의 스크립트, `scripts`, 설정 파일

## 작업 4: 합쳐서 확인

- [ ] `npm run check` 통과
- [ ] 값 견주기: 달라진 값이 테스트 제목과 셰이더의 주석 줄뿐임
- [ ] 브라우저: `verify-arduino-lab`의 여정 넷 통과

## 작업 5: 문서와 커밋

- [ ] `AGENTS.md`: 주석 규칙, 스크립트 목록
- [ ] `README.md`: 스크립트 목록
- [ ] `docs/TASKS.md`: 변경 순서 표
- [ ] 커밋 (푸시, PR, 머지는 하지 않음)
