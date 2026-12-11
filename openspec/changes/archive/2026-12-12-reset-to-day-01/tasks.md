# Tasks

## 1. 지우기 전의 기준

- [x] 1.1 태그 `all-lessons-2026-12-11`을 수업 35개가 모두 있는 마지막 커밋(2f32160, 이 변경의 바로 앞)에 붙인다.
- [x] 1.2 남길 수업 넷의 화면을 찍어 둔다: `board`, `circuit`, `meet`, `blink`의 두 보기, 실행 전과 실행 중, 조작 카드, 폭 1440 · 900 · 390px(18장). 카드의 자리, 핀 표시, 실행 기록의 글도 함께 떠 둔다.

## 2. 수업과 그 수업만 쓰던 파일

- [x] 2.1 `src/lessons/day2` ~ `day9`와 `extra`를 지우고 `src/lessons/index.ts`의 묶음을 시작하기와 1일차로 줄인다.
- [x] 2.2 그 수업만 쓰던 장치(`battery-pack`, `button`, `buzzer`, `light-sensor`, `power-rail`, `servo`, `sonar`, `state-diagram`, `time-strip`), 3D 모델(`battery`, `buzzer`, `servo`, `sonar`, `time-strip`), `src/sim`의 `bounce` · `print` · `random`과 그 테스트를 지운다.
- [x] 2.3 `first_upload.ino`와 `blink_timing.ino`를 뺀 원본 스케치 사본을 지운다.

## 3. 공용 코드에서 걷어 내기

- [x] 3.1 측정 기록: `MeasureLog.tsx`, `lib/measure.ts`, `MeasureSpec`, `Workbench`의 기록과 CSS.
- [x] 3.2 시리얼 출력: `SimIO.serial`, 실행 도우미의 `Serial`, `serialBaud()`, 모니터의 통신 속도와 이름 바꾸기, TX LED 깜빡임. 창의 제목은 늘 "실행 기록"으로 둔다.
- [x] 3.3 부품 끌기와 누르기: `scene/pointer.ts`를 고르기만 남기고, 끌 수 있다는 표시와 장면에서 값 바꾸기(`setValue`)를 지운다. `HoldParam`, `HoldControl`도 지운다.
- [x] 3.4 핀 표시: `lib/pin-state.ts`와 PWM · 아날로그 · 서보 표시를 지우고 `PinReadout`을 HIGH · LOW만 남긴다. `SimIO.pin(name, level)`에서 모드를 뺀다.
- [x] 3.5 소리: `SoundToggle.tsx`, `lib/sound.ts`, `SimIO.tone`, `savedSound`.
- [x] 3.6 전원 나누기와 연결 표시: `BAT`, 전원 레일, 옆으로 꽂는 점퍼선, 조작 카드의 `connector`.
- [x] 3.7 상태 전이도 판과 넓은 부품: `StateDiagramPanel.tsx`, `DeviceSpec.panel`, `data-tall`, `--card-top`, 따로 보이기(`vital`, `near`, `spans`), `stage.overlay`.
- [x] 3.8 값의 규칙: `constrain`, `showIf`, 선택지의 코드 조각(`resolveChoices`), `optional`과 "선택" 꼬리표, `Rig.idle`.
- [x] 3.9 실행 도우미: `analogWrite`, `analogRead`, `millis`, `tone`, 서보, 평소 줄과 드문 줄의 규칙을 지우고, 기다리지 않는 `loop()`의 지킴이만 남긴다.
- [x] 3.10 장치: `devices/lamp.ts`에서 밝기와 레일 배치를 지우고, `devices/traffic.ts`를 불빛 하나로 다시 쓴다. 5V에 잇는 `circuit`의 배선 글은 전과 같게 둔다.
- [x] 3.11 3D 모델과 아이콘: 조도센서 · 버튼 모듈, `scene/discrete.ts`, `createPot`, 글자 판(`Badge`, `createTextSprite`), 쓰지 않는 재질과 아이콘 여덟 개.
- [x] 3.12 `globals.css`에서 지운 화면의 규칙을 지운다(752 → 670줄).
- [x] 3.13 확인 항목이 없는 수업: `Lesson.checks`를 꼭 적게 하고, 탭 없이 설명만 보이는 수업 정보와 빈 목록의 가지를 지운다.

## 4. 찌꺼기와 테스트

- [x] 4.1 스캔으로 찌꺼기를 찾아 지운다: 아무도 가져다 쓰지 않는 내보내기, 한 번만 나오는 멤버 이름, 코드에 없는 CSS 선택자. 더 나오지 않을 때까지 되풀이한다.
- [x] 4.2 테스트를 남은 수업과 남은 기능의 경우로 줄인다: `lessons.test.ts`(수업 넷, 묶음 둘, 진도 0/4), `controls.test.ts`(1일차의 값으로 다시 씀), `program.test.ts`, `runtime.test.ts`, `views.test.ts`, `plan.test.ts`, `netlist.test.ts`, `devices.test.ts`, `sketch.test.ts`, `progress.test.ts`, `day1.test.ts`.

## 5. 스펙과 대기 중이던 변경

- [x] 5.1 `lessons-day-02` ~ `09`, `lessons-extra`를 없애는 델타를 쓰고 `.openspec.yaml`에 `retire_capabilities: true`를 둔다.
- [x] 5.2 공용 스펙(`circuit-views`, `lesson-catalog`, `sketch-simulation`, `stage-interaction`, `workbench-layout`, `lesson-checklist`, `keyboard-shortcuts`)의 델타를 쓴다: 지운 기능은 REMOVED, 예만 바뀌는 것은 MODIFIED, 시나리오가 빠지는 것은 이름을 바꿔 지우고 다시 넣기. `stage-interaction`의 Purpose는 본 스펙에서 고친다.
- [x] 5.3 대기 중이던 변경 `add-sonar-obstacle`, `add-signal-display`, `add-schematic-view`를 내린다.
- [x] 5.4 `openspec/config.yaml`의 프로젝트 설명에 지금 상태와 태그를 적는다.

## 6. 전체 확인과 문서

- [x] 6.1 `npm run check`(타입 검사, 테스트, 빌드)와 `openspec validate --all`이 통과한다. 빌드가 만드는 수업 주소는 넷이다.
- [x] 6.2 Playwright로 1.2의 18장을 다시 찍어 견준다. 떠 둔 숫자와 글은 진도만 다르고, 콘솔 오류는 없다.
- [x] 6.3 새로 빌드한 서버에서 지운 주소(`/lessons/servo`, `/lessons/knob`)가 404이고 `/`가 `/lessons/board`로 가는지 확인한다.
- [x] 6.4 화면만 보는 검토와 코드를 보는 검토를 받고, 사소한 것만 남을 때까지 고친다.
- [x] 6.5 지운 수업의 스크린샷(`docs/screenshots/day-02` ~ `day-09`, `parking-light`, `part-card-values`, `ui/`의 여섯 장)을 지우고, 지운 수업(`parking-alarm`)으로 찍었던 `serial-height/`의 두 장을 `blink`로 다시 찍는다.
- [x] 6.6 `README.md`를 남은 수업과 기능으로 고치고, `docs/TASKS.md`를 지금 상태와 새 순서, "다시 넣을 것"으로 다시 쓰고, `docs/reference-app-comparison.md`의 맨 위에 한 줄을 더한다.
