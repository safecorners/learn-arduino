# Tasks

## 1. 기반

- [ ] 1.1 브레드보드에 꽂지 않는 부품(`Footprint.standalone`), 건전지 + 연결점(`BAT`), 브레드보드 회로 검사가 레일에서 시작하는 선을 셈. 테스트가 통과하면 끝.
- [ ] 1.2 조도센서 모듈의 자리 옵션(`spot`). 기존 테스트가 통과하면 끝.

## 2. 장치

- [ ] 2.1 `src/circuit/devices/servo.ts`: 신호 D9, 레일에서 받는 전원, `attach`/`write`, 3D의 팔과 각도판. 테스트(핀 표시, attach 전에는 신호 없음, 각도 자르기)가 통과하면 끝.
- [ ] 2.2 `src/circuit/devices/battery-pack.ts`와 `src/scene/battery.ts`: 레일에 꽂는 두 선과 공통 GND. 테스트(선 6가닥, 보드 5V를 쓰지 않음, 회로 검사)가 통과하면 끝.

## 3. 수업

- [ ] 3.1 `node scripts/sync-sketches.mjs 7`로 비교용 스케치를 다시 뽑는다.
- [ ] 3.2 `servo`(원본 단독 테스트로 바꾸고 7일차로 옮김), `light-servo-map`, `servo-gate`를 만들고 `extra/servo.ts`를 지운다. 목록 테스트를 고친다. 테스트(원본 스케치와 같음, 각도 순서와 시간, `map()`과 `constrain()`, 열고 닫기, `NO_ECHO`에서 위치 유지, 진도 21)가 통과하면 끝.

## 4. 전체 확인과 문서

- [ ] 4.1 `npm run check`가 통과하고 빌드가 수업 26개의 페이지를 만든다.
- [ ] 4.2 브라우저에서 확인하고 스크린샷을 남긴다. 코드를 보지 않고 화면만 보는 검토자가 사소한 결점만 남았다고 판단할 때까지 고친다.
- [ ] 4.3 `README.md`의 수업 목록과 설명을 고친다.
- [ ] 4.4 `docs/TASKS.md`의 7일차 선택 수업, 변경 7b의 상태와 PR, "확정할 것"을 적는다.

## Workflow follow-up

- 커밋을 푸시하고 PR을 만든다.
- PR이 머지되면 다음 변경(`add-day-08-millis-traffic`)의 첫 커밋에서 이 변경을 `openspec archive`한다.
