# Tasks

## 1. 장치

- [x] 1.1 `src/circuit/devices/time-strip.ts`와 `src/scene/time-strip.ts`: 0~10초 눈금, 켠 시각과 지금 시각의 깃발, 경과 시간 막대와 글자, 기다릴 시간의 끝. 카드 그림 `clock`. 테스트(선 없음, 두 보기에서 같은 자리)가 통과하면 끝.

## 2. 수업

- [x] 2.1 `node scripts/sync-sketches.mjs 8`로 비교용 스케치를 뽑는다.
- [x] 2.2 `millis-concept`, `millis-traffic-red`, `millis-traffic-independent`와 8일차 묶음을 만든다. 테스트(원본 스케치와 같음, 경과 시간과 빨간불, `changed at(ms)` 출력, 원본 표의 불빛, 한 간격만 바꾸기, 진도 24)가 통과하면 끝.

## 3. 전체 확인과 문서

- [x] 3.1 `npm run check`가 통과하고 빌드가 수업 페이지를 만든다.
- [x] 3.2 브라우저에서 확인하고 스크린샷을 남긴다. 코드를 보지 않고 화면만 보는 검토자가 사소한 결점만 남았다고 판단할 때까지 고친다.
- [x] 3.3 `README.md`의 수업 목록과 설명을 고친다.
- [x] 3.4 `docs/TASKS.md`의 8일차 수업, 변경 8의 상태와 PR, "확정할 것"을 적는다.

## Workflow follow-up

- 커밋을 푸시하고 PR을 만든다.
- PR이 머지되면 다음 변경(`add-day-09-door-state-machine`)의 첫 커밋에서 이 변경을 `openspec archive`한다.
