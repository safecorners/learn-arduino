# Tasks

## 1. 준비

- [x] 1.1 OpenSpec을 초기화하고 `openspec/config.yaml`, `docs/TASKS.md`를 쓴다. `openspec list --json`이 이 저장소를 root로 보여 주면 끝.
- [x] 1.2 `vitest`를 개발 의존성으로 넣고 `vitest.config.ts`(환경 `node`, `@` 별칭)와 `test` 스크립트를 만든다. `npm test`가 오류 없이 끝나면 끝.
- [x] 1.3 `scripts/sync-sketches.mjs`로 원본 MDX에서 1일차 스케치 2개(`first_upload.ino`, `blink_timing.ino`)를 `src/lessons/__fixtures__/sketches/`에 뽑는다. 두 파일이 원본 `day-01.mdx`의 코드 블록과 같으면 끝.

## 2. 동작이 바뀌지 않는 정리

- [x] 2.1 브레드보드 격자 상수와 구멍 묶음 계산을 `src/scene/grid.ts`로 옮기고 `parts.ts`가 그것을 쓰게 한다. 격자 테스트(구멍 유무, 전원 레일의 빈칸, 묶음 이름)가 통과하고 브레드보드 모습이 그대로면 끝.
- [x] 2.2 `Lesson`을 `SceneLesson`과 `CircuitLesson`으로 나누고 `mount(stage, values)`를 `mount(ctx)`로 바꾼다. `code`는 선택 항목이 된다. 기존 수업 4개를 고치고 `npm run typecheck`가 통과하면 끝.
- [x] 2.3 `LessonInfo`가 배선을 수업에서 읽지 않고 prop으로 받게 한다. `knob`과 `servo`의 배선 탭이 전과 같이 보이면 끝.

## 3. 일차 묶음과 확인 체크

- [x] 3.1 `Unit`과 `units`를 만들고 수업 파일을 `src/lessons/day1/`, `src/lessons/extra/`로 옮긴다. 목록 테스트(id 중복 없음, 기존 id 4개 있음, 정적 주소 수 = 수업 수)가 통과하면 끝.
- [x] 3.2 `src/lib/progress.ts`에 완료 판정을 만들고 `arduino-lab:checks` 저장소를 추가한다. 완료 판정 테스트(스케치 있는 수업, 스케치 없는 수업, 선택 수업 제외)가 통과하면 끝.
- [x] 3.3 `LessonNav`를 묶음별 목록으로 바꾼다: 한 번에 하나만 펼침, 묶음 안 번호, "선택" 표시, 머리글의 끝낸 수, 끝에서 멈추는 이전/다음. 브라우저에서 묶음을 펴고 접고 이전/다음으로 묶음을 넘어가면 끝.
- [x] 3.4 `Lab`의 진도를 필수 수업 기준으로 세고, 좁은 화면(1100px 아래)의 목록 배치를 고친다. 900px 너비에서 목록이 옆으로 밀리고 글자가 줄바꿈되지 않으면 끝.
- [x] 3.5 `LessonInfo`에 머리글(묶음 · 순서, 꼬리표)과 "확인" 탭(`Checklist`)을 넣는다. 체크하고 새로 고쳐도 남아 있고 탭 이름의 수가 맞으면 끝.

## 4. 스케치와 실행 도우미

- [x] 4.1 `src/lib/sketch.ts`: `code`가 없는 수업, `derive`로 만든 값, `enum`/`switch`/`case`/`break` 키워드, `LED_BUILTIN` 상수, `UL` 접미사를 처리한다. 스케치 테스트가 통과하면 끝.
- [x] 4.2 `CodePanel`이 실험 값이 아닌 자리표시자를 단추가 아닌 글자로 그리고, `Workbench`가 스케치 없는 수업에서 스케치 영역을 숨긴다. `npm run typecheck`가 통과하면 끝 (화면은 6.1, 6.3에서 확인).
- [x] 4.3 `src/sim/clock.ts`, `src/sim/program.ts`(`createProgram`)를 만든다. 테스트(delay만큼 기다림, `millis()`, 기다리지 않는 `loop()`도 시간이 감, 실행 중 값 바꾸기, 강조 순서, 멈춘 뒤 다시 실행)가 통과하면 끝.

## 5. 회로 계층과 보기 전환

- [x] 5.1 `src/circuit/types.ts`, `colors.ts`, `plan.ts`(`planWiring`)를 만든다. 테스트(GND 핀 고르기, 전선 색, 같은 핀 두 번 쓰면 오류, 5V 둘이면 오류)가 통과하면 끝.
- [x] 5.2 `src/circuit/netlist.ts`(브레드보드 회로 검사)를 만든다. 테스트(올바른 회로 통과, 없는 구멍·겹친 구멍·단락·뜬 다리 검출)가 통과하면 끝.
- [x] 5.3 장치 `trafficLight`, `led`의 `footprint`와 `create`를 만든다(`src/circuit/devices/`). 테스트(두 보기의 선, handle이 핀 상태를 알림, 멈추면 꺼짐)가 통과하면 끝.
- [x] 5.4 `src/circuit/runtime.ts`(장치와 `program()`을 묶어 `Rig`로)를 만든다. 테스트(값 전달, 시작·멈춤, 전선 빼기, 전원)가 통과하면 끝.
- [x] 5.5 `src/scene/modules.ts`에 신호등 모듈을 만들고, 장치의 `build`와 `src/circuit/assemble.ts`(3D 조립)를 만든다. `npm run typecheck`가 통과하면 끝 (모습은 6.1에서 확인).
- [x] 5.6 `arduino-lab:view` 저장소와 `resolveView`, `ViewToggle`을 만들고 `Lab`·`Workbench`·`ParamPanel`에 잇는다. `resolveView` 테스트가 통과하고 `npm run typecheck`가 통과하면 끝 (전환은 6.1에서 확인).

## 6. 1일차 수업

- [x] 6.1 `circuit` "전기가 흐르는 길 만들기"를 만든다. 테스트(전원과 연결에 따른 LED, 두 보기의 배선과 회로 검사)가 통과하고, 브라우저에서 두 보기의 전선이 배선 표의 핀에 꽂혀 있고 전원·연결을 바꾸면 LED가 따라 바뀌면 끝.
- [x] 6.2 `meet` "내 첫 코드 업로드하기"를 원본에 맞춘다. 원본 일치 테스트(`first_upload.ino`)가 통과하고, 브라우저에서 실행과 보드 둘러보기가 되면 끝.
- [x] 6.3 `blink` "깜빡이는 속도 바꾸기"를 회로 선언으로 다시 쓴다. 테스트(원본 일치 `blink_timing.ino`, D13이 200/800ms로 바뀜, 강조 줄이 스케치에 있음, 두 보기의 배선)가 통과하고, 브라우저에서 "보드만"과 브레드보드 보기 모두 깜빡이면 끝.
- [x] 6.4 모든 수업에 걸친 테스트를 넣는다: 템플릿(자리표시자가 모두 실험 값이나 `derive` 값, 채운 코드에 `{{` 없음), 원본 스케치 파일과 수업이 1:1, 확인 항목 id 중복 없음. `npm test`가 통과하면 끝.

## 7. 전체 확인과 문서

- [x] 7.1 `npm run typecheck`, `npm test`, `npm run build`가 모두 통과하고 빌드가 수업 5개의 페이지를 만든다.
- [x] 7.2 브라우저에서 확인하고 스크린샷을 남긴다: 수업 5개(회로 수업은 두 보기), 실행 줄·핀 표시·3D가 맞음, "복사"한 스케치가 원본과 같음, 확인 체크와 진도, 1100px 아래 배치, 콘솔 오류 없음.
- [x] 7.3 `README.md`의 수업 목록, 구조, "수업 추가하기"를 고친다. 적힌 명령과 경로가 실제와 맞으면 끝.
- [x] 7.4 `docs/TASKS.md`에서 기반 항목과 1일차 수업을 체크하고 변경 1의 상태와 PR을 적는다.
- [x] 7.5 원본 수업 문서(1~9일차 MDX, 부품 도감, 9일차 그림)를 `docs/10days-arduino/`로 그대로 복사하고, `scripts/sync-sketches.mjs`와 테스트가 이 문서를 읽게 한다. 복사본이 원본과 같고, 수업의 제목·꼬리표·확인 항목·스케치가 문서와 같다는 테스트가 통과하면 끝.

## Workflow follow-up

- 커밋을 푸시하고 PR을 만든다. 머지는 사용자가 한다.
- PR이 머지되면 다음 변경(`add-day-02-traffic-light`)의 첫 커밋에서 이 변경을 `openspec archive`한다.
