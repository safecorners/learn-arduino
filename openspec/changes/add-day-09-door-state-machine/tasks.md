# Tasks

## 1. 장치

- [x] 1.1 `src/circuit/devices/state-diagram.ts`와 `src/components/stage/StateDiagramPanel.tsx`(3D 화면 위에 붙인 판): 시작점, 두 상태, 전이 화살표와 글자, 자기 전이, 지금 상태와 지나간 화살표 표시, 열린 뒤 지난 시간. 테스트(선 없음, 부품 카드가 아닌 판)가 통과하면 끝.

## 2. 수업

- [x] 2.1 `node scripts/sync-sketches.mjs 9`로 비교용 스케치를 뽑는다.
- [x] 2.2 `door-states`, `door-button-debounce`, `door-basic`, `door-extend`와 9일차 묶음을 만든다. 테스트(원본 스케치와 같음, 전이 규칙, `PRESS` 한 번, 3초 뒤 닫힘, 다시 누르면 연장, 누른 채 유지, 진도 28)가 통과하면 끝.

## 3. 전체 확인과 문서

- [x] 3.1 `npm run check`가 통과하고 빌드가 수업 페이지를 만든다.
- [x] 3.2 브라우저에서 확인하고 스크린샷을 남긴다. 코드를 보지 않고 화면만 보는 검토자가 사소한 결점만 남았다고 판단할 때까지 고친다.
- [x] 3.3 `README.md`의 수업 목록과 설명을 고친다.
- [x] 3.4 `docs/TASKS.md`의 9일차 수업, 변경 9의 상태와 PR, "확정할 것"을 적는다.

## Workflow follow-up

- 커밋을 푸시하고 PR을 만든다.
- PR이 머지되면 다음 변경(`add-parts-catalog`)의 첫 커밋에서 이 변경을 `openspec archive`한다.
