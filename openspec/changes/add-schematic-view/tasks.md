# Tasks

## 1. 회로도 모델

- [ ] 1.1 `src/circuit/netlist.ts`에서 이어진 구멍의 묶음을 `netsOf()`로 내놓는다. `checkBreadboard()`의 결과가 그대로인지 기존 테스트로 확인한다.
- [ ] 1.2 `src/circuit/types.ts`의 `Leg`에 `symbol`을 더하고 장치(LED, 신호등, 조도센서, 버튼, 부저)의 낱개 부품에 종류를 적는다.
- [ ] 1.3 `src/circuit/schematic.ts`에 `schematicOf()`를 만든다(상자, 한 줄, 갈라지는 길, 레일에서 받는 전원, 건전지). 테스트: `traffic-red-blink` 브레드보드(11번 핀 → 저항 → LED → GND), 모듈(상자와 단자), `light-sensor-read` 브레드보드(갈라짐), `button-module-read` 브레드보드(풀다운), `parking-light`(두 부품), `servo`(건전지와 공통 GND), `parking-alarm` 모듈(레일로 나눈 5V).
- [ ] 1.4 모든 수업의 모든 보기에서 `schematicOf()`가 예외 없이 돌고, 회로도의 보드 핀이 `planWiring()`의 보드 핀과 같은지(전원 핀은 종류로 견줌) 확인하는 테스트를 `lessons.test.ts`에 더한다.
- [ ] 1.5 `describe()`를 만들고 스펙의 두 문장("11번 핀 → 220Ω 저항 → 빨간 LED → GND", "2번 핀 → 초음파 센서 Trig")을 테스트한다.

## 2. 그리기

- [ ] 2.1 `Schematic.tsx`: UNO 상자, 줄, 기호 여섯 가지(저항, LED, 광센서, 스위치, 부저, 이름 상자), 전원 기호 셋, 갈라지는 점, 부품 상자와 단자 이름, 범례를 SVG로 그린다.
- [ ] 2.2 글 목록(화면에는 보이지 않게)과 `role="img"`의 요약을 단다. 부품 묶음에 초점과 올리기를 달아 `stage.markPart()`를 부른다.
- [ ] 2.3 브라우저에서 1.3의 수업들을 두 보기로 열어 선이 겹치거나 엇갈리지 않는지, 글자가 잘리지 않는지 확인한다(폭 1440px, 390px). 화면만 보는 검토자가 3D의 연결과 회로도를 견준다.

## 3. 여닫기

- [ ] 3.1 `savedSchematic`과 `SchematicToggle`을 더하고 도구 막대의 "전류 흐름" 뒤에 둔다(점퍼선이 있을 때만).
- [ ] 3.2 `StageOverlay`의 왼쪽 위 자리에 회로도 판을 그린다: 조작 카드와 한 번에 하나, 장면이 비켜 서기, 닫기 단추, `Esc`. 닫으면 초점이 "회로도" 단추로 돌아오는지 확인한다.
- [ ] 3.3 `shortcutOf()`에 `C`를 더하고 테스트한다(`⌘C`는 듣지 않음, 글 쓰는 칸, 점퍼선이 없는 화면).
- [ ] 3.4 열어 둔 상태가 수업을 옮기고 새로 고쳐도 그대로인지, 점퍼선이 없는 수업에서는 판이 없는지, 보기를 바꾸면 회로도가 바뀌는지 확인한다.

## 4. 전체 확인과 문서

- [ ] 4.1 `npm run check`와 `openspec validate --all`이 통과한다.
- [ ] 4.2 Playwright로 스펙의 시나리오를 확인한다. 읽기 도구용 글 목록은 접근성 트리(`page.accessibility.snapshot()`)로 본다.
- [ ] 4.3 `docs/TASKS.md`와 `README.md`를 고치고 스크린샷을 `docs/screenshots/schematic/`에 둔다.
