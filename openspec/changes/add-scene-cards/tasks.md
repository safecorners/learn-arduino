# Tasks

## 1. 부품 정보와 값의 자리 (React 없는 층)

- [x] 1.1 `src/lessons/types.ts`에 `PartInfo`, `IconName`, `ParamBase.on`, `WireInfo.part`, `Rig.parts`, `Rig.wireAnchors`, `SceneLesson.parts`를 더하고 `Wiring.connector`를 `PartInfo.connector`로 옮긴다. 타입 검사가 통과하면 끝.
- [x] 1.2 `src/circuit/`: `Footprint.card`와 `Built.body`, `planWiring`의 전선 `part`, `mountCircuit`의 `parts`·`wireAnchors`, `partsOf(lesson, view)`. 장치 셋(`traffic`, `led`, `light-sensor`)에 보기마다 `card`를 적는다. `src/lessons/board-parts.ts`에 보드, 브레드보드, 보드 위의 부분 8개를 적는다.
- [x] 1.3 수업을 고친다: `meet`(보드의 부분 8개가 카드, `part` 값 삭제), `circuit`·`blink`·4일차 공통 값·`knob`에 `on`, `knob`과 `servo`의 `parts`와 전선의 `part`, 도움말의 "배선 탭"·"실험 값" 문구.
- [x] 1.4 `src/lib/controls.ts`의 `routeParams`, `src/lib/labels.ts`의 `labelsOf`, `src/lib/persist.ts`의 `savedLabels`. 테스트(`controls.test.ts`, `labels.test.ts`)가 통과하면 끝.
- [x] 1.5 `src/lessons/lessons.test.ts`에 수업 × 보기 검사를 더한다: 부품 카드가 있고 id가 겹치지 않음, `on`과 전선의 `part`가 그 화면의 부품, 카드 글의 길이와 글자, 보드 위의 부분 이름, 부품이 있는 보기마다 `card`.

## 2. 3D 장면

- [x] 2.1 `src/scene/camera.ts`(`fitZoom`, `ease`, `ndcToScreen`, `fitScale`, `insetShift`)와 테스트.
- [x] 2.2 `Stage`: `onFrame`, `toScreen`, `size`, `focus`, `remember`, `resetView(glide)`, `markPart`. 시점이 0.42초에 걸쳐 옮겨 가고, 움직임 줄이기를 켠 기기에서는 바로 바뀌면 끝.
- [x] 2.3 `Stage.setInset`과 `Stage.fit`: 가려진 가장자리(왼쪽, 오른쪽, 위, 아래)를 빼고 남은 자리에 장면이 다 들어오게 맞춘다. 브레드보드 보기에서 오른쪽 끝이 패널 단추에 가려지지 않고, 조작 카드를 열면 장면이 옆으로 비켜 서면 끝.
- [x] 2.4 `Pointer`의 `setSelectables`·`onSelect`(5px 안에서 뗀 클릭만), `callout.ts`의 부품 테두리(`createFrame`), `parts.ts`의 `wireApex`.

## 3. 카드

- [x] 3.1 `src/lib/callouts.ts`의 `layoutCallouts`: 점 가까이의 후보 자리를 값으로 매겨 고른다. 부품의 자리는 볼록한 다각형(`hullOf`, `covered`). 테스트(`callouts.test.ts`)가 통과하면 끝.
- [x] 3.2 `src/components/stage/`: `Icon`, `LabelsToggle`, `CalloutLayer`(점, 카드, 점선을 프레임마다 DOM에 직접 씀), `Inspector`, `StageOverlay`. `Lab`이 `.stage-overlay`를 만들고 `Workbench`가 `createPortal`로 그린다.
- [x] 3.3 부품 카드: 수업 × 보기마다 부품 수만큼 카드가 뜨고 서로 겹치지 않으며, 시점을 돌리면 따라 움직인다.
- [x] 3.4 배선 카드: "배선"을 고르면 점퍼선 수만큼 카드가 뜨고, 올리거나 누르면 왼쪽 위 안내에 설명이 나오고 보드 핀에 표시가 생긴다.
- [x] 3.5 조작 카드: 부품·점·카드를 누르면 뜨고, 값·이어진 선·"여기로 확대"·"기본값"·"실행해서 보기"가 동작한다. Esc, 닫기 단추, 빈 곳 클릭, 보기 전환으로 닫힌다. 초점이 카드로 갔다가 연 곳으로 돌아온다.
- [x] 3.6 좁은 3D 화면(560px 미만): 카드는 이름만, 조작 카드는 위쪽에 뜨고 값이 첫 화면에 보이며, 고른 부품으로 다가갔다가 닫으면 돌아온다.

## 4. 수업 패널

- [x] 4.1 `LessonInfo`에서 배선 탭을 없애고 `WiringPanel.tsx`를 지운다. 커넥터 그림은 조작 카드로 옮긴다.
- [x] 4.2 `ParamPanel`이 `ParamControl`과 `revealParam`을 내보내고, `Workbench`가 값을 `routeParams`로 나눠 "스케치 값"(스케치 위), 측정 기록, 조작 카드에 놓는다. "기본값"은 자리마다 그 자리의 값만 되돌린다.
- [x] 4.3 코드의 값 단추가 그 값이 있는 곳(조작 카드 또는 스케치 값)으로 간다. 3D 화면을 띄우지 못하면 부품의 값도 패널에 나온다.
- [x] 4.4 `globals.css`: 카드, 점, 점선, 조작 카드, 배선 안내, 도구 막대의 카드 표시, 핀 표시의 자리(오른쪽 위), 좁은 화면.

## 5. 전체 확인과 문서

- [x] 5.1 `npm run typecheck`, `npm test`, `npm run build`가 모두 통과하고 빌드가 만드는 수업 페이지 수가 전과 같다(16개).
- [x] 5.2 브라우저에서 확인한다(수업 16개 × 보기): 카드 수와 겹침, 조작 카드 열기와 닫기, 슬라이더와 가림판 끌기의 맞물림, 키보드만으로 열고 조작하고 닫기, 여기로 확대와 화면 초기화, 실행해서 보기, 카드 표시 저장, 값의 자리, 1000px와 390px 폭, 콘솔 오류 없음.
- [x] 5.3 화면만 보는 검토자(코드와 문서를 보지 않는 서브 에이전트)에게 대표 화면 14장을 보여 주고, 사소한 문제만 남을 때까지 고친다.
- [x] 5.4 `docs/screenshots/day-01`~`day-05`의 스크린샷 28장을 같은 이름으로 다시 찍고, `docs/screenshots/ui/`의 대표 화면을 새로 찍는다.
- [x] 5.5 `README.md`의 화면 설명(카드, 조작 카드, 스케치 값, 저장하는 값, 폴더 구조)을 고친다.
- [x] 5.6 `docs/TASKS.md`에 U2의 상태와 PR, "화면" 체크 항목, "확정할 것"을 적는다.

## Workflow follow-up

- 커밋을 푸시하고 PR을 만든다. 머지는 검토 뒤에 사용자가 한다.
- PR이 머지되면 다음 변경의 첫 커밋에서 이 변경을 `openspec archive`한다. 이때 `circuit-views`, `stage-interaction`, `sketch-simulation`의 Purpose에 남은 "배선 표"와 "실험 값" 문구를 함께 고친다.
- 보류해 둔 6일차(`feat/day-06-button-debounce`)를 main에 리베이스한다. 버튼의 "누르는 단추"는 조작 카드에 넣고(`on: 'button'`), 버튼 장치에 `card`를 적는다.
