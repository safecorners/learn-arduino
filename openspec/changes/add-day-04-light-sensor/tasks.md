# Tasks

## 1. 시리얼 출력

- [x] 1.1 `SimIO`에 `serial(line)`을, `Arduino`에 `a.serial.begin/print/println`을 더한다(`src/lessons/types.ts`, `src/sim/program.ts`, `src/circuit/testing.ts`). `print`는 줄을 모으고 `println`에서 한 줄을 내보낸다. `begin()` 없이는 나가지 않고, 멈추면 모은 줄을 버린다. 테스트가 통과하면 끝.
- [x] 1.2 모니터: `src/lib/sketch.ts`에 `serialBaud(source)`를 더하고, `SerialMonitor`가 알림과 시리얼 줄을 구별해 보여 주며 머리에 통신 속도 또는 "실행 기록"을 적는다. `Workbench`의 TX LED는 `serial`에서만 깜빡인다. `knob`의 `Serial.println`을 `sim.serial`로 바꾼다. `serialBaud` 테스트와 기존 테스트, `npm run typecheck`가 통과하면 끝 (모습은 4.2에서 확인).

## 2. 조도센서와 끌기

- [x] 2.1 `src/circuit/devices/light-sensor.ts`: 두 보기의 배선과 다리, 값의 모형(빛 = 주변 밝기 × (1 − 0.9 × 가린 정도), 값 = 1010 × 빛^0.55 + 흔들림), `read()`의 핀 알림, `reset`. 테스트(방향, 범위, 흔들림의 폭과 재현, 핀 알림, 두 보기의 배선, 브레드보드 회로 검사)가 통과하면 끝.
- [x] 2.2 3D 부품: `src/scene/modules.ts`에 조도센서 모듈, `src/scene/discrete.ts`에 CdS, 가림판, 빛줄기를 만들고 장치의 `build()`가 두 보기에 놓는다. 실험 값을 바꾸면 가림판이 움직이고 손전등에서 빛줄기가 보인다. `npm run typecheck`가 통과하면 끝 (모습은 3.1에서 확인).
- [x] 2.3 끌기: `src/scene/pointer.ts`를 만들어 `Stage`에 붙이고, `BuildEnv.draggable`과 `BuildEnv.setValue`로 장치에 잇는다. 가림판을 끌면 `cover` 값이 5% 간격으로 바뀐다. `npm run typecheck`가 통과하면 끝 (동작은 3.1에서 확인).

## 3. 4일차 수업

- [x] 3.1 `node scripts/sync-sketches.mjs 4`로 비교용 스케치를 뽑고, `src/lessons/day4/`에 묶음과 `light-sensor-read` "조도센서의 값 읽기"를 만들어 `units`에 넣는다. 목록 테스트를 고친다(묶음 이름에 "4일차"). 테스트(원본 스케치와 같음, 문서의 제목·꼬리표·확인 항목, 0.5초마다 `light:` 한 줄, 가리면 값이 작아짐, 간격을 바꾸면 따라감, 강조하는 줄, 두 보기의 값이 같음)가 통과하고, 브라우저에서 두 보기 모두 가림판을 끌면 값이 바뀌고 빈 곳을 끌면 시점이 돌면 끝.
- [x] 3.2 측정 기록: `src/lib/measure.ts`(줄 더하기, 범위, 기준값 판정)와 `MeasureLog`, 수업의 `measure` 선언, `Workbench`의 연결. 테스트(더하기, 범위, 판정의 네 경우)가 통과하면 끝.
- [x] 3.3 `light-measure` "밝을 때와 어두울 때 비교하기"를 만든다. 테스트(스케치가 `light_sensor_read.ino`와 같음, 상황 정하기, 시리얼 줄에서 값 꺼내기, 교실 < 창가 < 손전등, 가리면 작아짐)가 통과하고, 브라우저에서 네 상황의 값이 표에 모이고 기준값 판정이 바뀌면 끝.

## 4. 전체 확인과 문서

- [x] 4.1 `npm run typecheck`, `npm test`, `npm run build`가 모두 통과하고 빌드가 수업 13개의 페이지를 만든다.
- [x] 4.2 브라우저에서 확인하고 스크린샷을 남긴다: 4일차 수업 2개를 두 보기에서 열어 배선 표와 3D 전선이 맞음, 실행 줄·핀 표시(A0 전압)·시리얼 모니터가 맞음, 모니터 머리의 "115200 baud", `knob`의 "9600 baud", 신호등 수업의 "실행 기록", "복사"한 스케치가 원본과 같음, 목록에 4일차 묶음이 있고 진도가 "n/11", 3일차 마지막 수업의 "다음"이 4일차로 감, 1~3일차 수업의 3D 모습이 전과 같음, 좁은 화면에서 측정 기록 표가 넘치지 않음, 콘솔 오류 없음.
- [x] 4.3 `README.md`의 수업 목록과 구조에 4일차를 넣는다. 적힌 수업 이름과 id가 실제와 맞으면 끝.
- [x] 4.4 `docs/TASKS.md`에서 4일차 수업 2개와 기반의 "3D 직접 조작: 끌기"를 체크하고 변경 4의 상태와 PR, "확정할 것"의 4일차 항목을 적는다.

## Workflow follow-up

- 커밋을 푸시하고 PR을 만든다.
- PR이 머지되면 다음 변경(`add-day-05-smart-streetlight`)의 첫 커밋에서 이 변경을 `openspec archive`한다.
