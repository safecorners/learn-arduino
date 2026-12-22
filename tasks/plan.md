# 구현 계획: add-current-flow (점퍼선의 전류 흐름)

Source spec: SPEC-add-current-flow.md (2026-12-18 승인, 정해야 할 것은 모두 기본안)

브랜치 `feat/current-flow`는 `main`의 `768d765`(스펙 커밋) 위에 있습니다. 할 일과 확인 칸은 `tasks/todo.md`에 있습니다.

## 문서로 확인한 것 (스펙의 정해야 할 것 7번)

- **three.js `Raycaster`** (설치된 0.187.0의 `src/core/Raycaster.js`): `intersect()`는 `object.layers.test(raycaster.layers)`가 참일 때만 그 물체에 광선을 대고, 자식은 그와 상관없이 훑습니다. 광선의 레이어는 기본이 0이라서, `FX_LAYER`(1)에만 있는 구슬 튜브는 건너뛰고 그 부모인 전선은 그대로 맞습니다. 문서(https://threejs.org/docs/pages/Raycaster.html)는 `layers`가 "교차 검사에서 물체를 골라 무시하게" 한다고만 적어서 소스로 확인했습니다. `Stage.isCovered`의 광선도 같습니다.
- **`TubeGeometry`의 `uv`** (`src/geometries/TubeGeometry.js`): 점을 `getPointAt(i / tubularSegments)`로 길이에 고르게 찍고 `uv.x = i / tubularSegments`입니다. 그래서 `uv.x × 곡선 길이`가 선을 따라 잰 mm입니다.
- **`ShaderMaterial`의 색 공간** (`src/renderers/webgl/WebGLPrograms.js`): 렌더 타깃에 그릴 때는 출력 색 공간이 작업 공간(선형)이고 톤 매핑을 하지 않습니다. 장면은 `OutlinePass`의 렌더 타깃에 그려지고 톤 매핑은 합성할 때 하니, 구슬 셰이더는 선형 값을 내고 `#include <colorspace_fragment>`를 넣어 다른 곳에 그릴 때도 맞게 합니다. 유니폼의 `THREE.Color`는 색 관리가 켜져 있어 선형 값입니다. 공식 설명서(color management)는 글이 읽히지 않아서 소스로 확인했습니다.
- **WCAG 2.2.2 멈추기, 정지, 숨기기** (https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html): 저절로 시작해 5초 넘게 다른 내용과 함께 움직이는 것은 멈추거나 숨길 수단이 있어야 합니다. 페이지 안의 조절 단추(G186)가 충분한 방법입니다. "전류 흐름" 단추와 `F`가 그 단추입니다.
- **`prefers-reduced-motion`** (MDN): 움직임을 "없애거나 줄이거나 바꾼" 화면을 바란다는 뜻입니다. 움직이는 구슬을 멈춘 구슬로 바꿉니다(뜻이 있는 표시라 없애지 않음).
- **켜고 끄는 단추** (WAI-ARIA APG Button): 상태는 `aria-pressed`(true/false)로 알리고, 상태가 바뀌어도 이름은 바꾸지 않습니다. 단추의 이름은 늘 "전류 흐름"입니다.

## 설계 결정

- **선의 신호는 순수 함수 하나가 정합니다**(`src/circuit/signals.ts`의 `wireSignals`). 받는 것: 선마다 그물(5V, GND, 신호 핀), 꽂혔는지, 장치가 그 선으로 전류가 흐른다고 하는지, 그리고 보드가 일하는지와 핀의 HIGH · LOW. 내는 것: 선마다 꼬리표(`5 V` `GND` `HIGH` `LOW` 또는 없음), 흐르는지, 방향(보드에서 나감, 보드로 들어옴). 3D 없이 Node 테스트로 봅니다.
- **장치는 흐르는지만 알립니다**(`Device.flowing(lead)`). 불빛 하나짜리 장치(LED, 신호등)는 LED가 켜져 있으면 두 선 모두 흐릅니다. `circuit`의 LED는 수업 동작이 "전원이 켜져 있고 끊긴 곳이 없을 때"만 켜니, 수업 파일을 고치지 않고도 스펙의 경우가 모두 맞습니다.
- **런타임이 나머지를 모읍니다**(`createRuntime`): 전원(처음은 켜짐, `board.setPower`), 꽂힌 선(처음은 모두, `wire().setPlugged`), 실행 중인지(`start` ~ `stop`), 핀의 HIGH · LOW(장치가 `env.pin`으로 알린 것. 시작과 멈춤 때 비움). "보드가 일하는 동안"은 스케치가 있는 수업에서는 실행 중이고 전원이 켜져 있을 때, 없는 수업에서는 전원이 켜져 있을 때입니다. 핀 표시와 같은 출처(장치가 알린 핀)라서 D13과 어긋나지 않습니다.
- **구슬은 3D 장면이 프레임마다 직접 움직입니다**(`src/scene/flow.ts`). 전선의 곡선에 조금 굵은 튜브를 덧씌우고 셰이더가 7mm마다 2mm짜리 구슬만 남깁니다. 프레임마다 바꾸는 것은 유니폼 둘(밀린 거리, 불투명도)뿐입니다. `FX_LAYER`에 두어 윤곽선과 광선에서 빠지고, 그림자를 만들지 않고, `Stage.fit()`이 재지 않게 표시합니다(`userData.unmeasured`).
- **실행과 상관없이 프레임마다 지난 시간을 받는 길**: `Stage.onFrame`의 듣는 쪽에 지난 시간(ms)을 넘깁니다. 지금 듣는 쪽은 인자를 받지 않아서 그대로입니다. `mountCircuit`이 듣고, `dispose`에서 그만 듣습니다.
- **켜고 끄는 것은 React가, 그리는 것은 장면이**: `Rig.setFlow(on)`로 알리고, 꼬리표 층(`SignalLayer`)은 `Rig.signals()`와 선의 곡선(`Rig.wirePaths`)을 프레임마다 읽어 DOM에 바로 씁니다. 글이 바뀔 때만 글을 고칩니다.
- **꼬리표의 자리는 순수 함수가 고릅니다**(`lib/callouts.ts`의 `placeTags`). 선 위의 후보 자리(곡선의 비율)를 선호 순으로 보고, 막힌 자리(카드, 점, 조작 카드, 도구 막대, 핀 표시, 배선 안내)와 먼저 놓은 꼬리표에 겹치지 않는 첫 자리를 고릅니다. 지금 자리가 비어 있으면 그대로 둬서 흔들리지 않습니다. 없으면 그 꼬리표만 감춥니다.
- **새 저장 키 `arduino-lab:flow`** (`savedFlow`, 처음은 켜짐). 읽을 때 `flowOf()`가 참 · 거짓이 아닌 값을 켜짐으로 봅니다.
- **`F`는 점퍼선이 있는 화면에서만 구독합니다.** 받는 쪽이 없으면 단축키 허브가 키를 건드리지 않아서(`createShortcutHub`), 없는 화면에서는 아무 일도 없습니다. ⌘ · Ctrl · Alt 조합은 `shortcutOf`가 이미 양보합니다.

## 작업 순서

1. 선의 신호: `signals.ts`, `Device.flowing`, 런타임, 테스트
2. 3D 구슬: `scene/flow.ts`, `Stage.onFrame`의 지난 시간, `mountCircuit`
3. 꼬리표 층: `placeTags`와 테스트, `SignalLayer`, CSS
4. 단추 · 저장 · `F` 키: `FlowToggle`, `savedFlow`, `shortcuts.ts`와 테스트, `Lab.tsx`
5. 동작 줄이기
6. 문서와 스크린샷
7. 성공 기준 전체 확인과 두 검토

## 위험과 대응

| 위험 | 대응 |
|---|---|
| 구슬 튜브가 선 누르기 · 올리기를 가로챔 | `FX_LAYER`에만 둠(광선은 레이어 0). 브라우저에서 말풍선과 설명 카드를 확인 |
| 처음 시점이 달라짐 | `fit()`이 구슬을 재지 않음. 구슬을 넣기 전과 뒤의 카메라 값을 견줌 |
| 윤곽선 굵기가 달라짐 | 법선 · 깊이 패스에서 빠짐(레이어 0만 그림). 스크린샷을 견줌 |
| 50ms 깜빡임에서 구슬이 번쩍거림 | 불투명도를 0.2초에 걸쳐 고르게 바꿈. 50ms마다 바뀌면 4분의 1까지만 차오름 |
| 꼬리표가 카드를 가리거나 흔들림 | 시점이 멈춘 뒤 자리를 고르고, 멈춘 동안에는 0.25초마다 다시 봄. 지금 자리를 먼저 봄 |
| 프레임 시간이 늚 | 셰이더는 유니폼 둘, DOM은 transform과 바뀐 글만. 개발자 도구로 켠 때와 끈 때를 잼 |
