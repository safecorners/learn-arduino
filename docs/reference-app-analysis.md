# 참고 앱 분석: learn-arduino-red.vercel.app

분석일: 2026-12-07. 배포된 번들(`main-3CRPKzgL.js`, `index-DWuxqWiy.js`, `ko-DFlxocrS.js`)을 정적으로 분석하고,
REA로 브라우저 시나리오를 한 번 실행해 관찰한 결과입니다. 소스맵이 없어서 원본 소스는 볼 수 없었습니다.
"관찰"은 확인한 사실이고, "추정"은 근거를 바탕으로 한 판단입니다.

## 1. 한눈에 보기

- 서버 없이 정적 파일만으로 동작하는 SPA입니다. Vite로 빌드했고, Three.js(WebGL)와 Web Audio를 씁니다. UI는 프레임워크 없이 직접 짠 클래스와 템플릿 문자열로 만듭니다(추정: React 같은 흔적이 없음).
- 백엔드 API는 없습니다(관찰). 시나리오에서 요청 26건이 모두 같은 출처에서 첫 로드 때만 발생했습니다. 수업 선택과 시뮬레이션 실행 뒤에는 요청이 0건이었습니다.
- 상태는 모두 `localStorage`에 저장됩니다.
- 언어마다 경로가 있습니다(`/ko/`, `/es/`, `/zh/` …). 각 경로의 HTML에는 `hreflang`, OG 메타, JSON-LD가 미리 들어 있습니다(SEO를 위한 사전 렌더링). 번역 문자열은 언어별 청크(`ko-*.js`, 68KB)로 따로 불러옵니다.

## 2. 시뮬레이터 동작 방식 (핵심)

**C/C++ 코드를 해석하거나 컴파일하지 않습니다.** 수업마다 미리 정의한 데이터와 직접 작성한 JS 동작 모델로 실행되는 것처럼 보여 줍니다.

### 2.1 수업 데이터 구조 (관찰)
```js
{
  id: 'blink' | 'button' | 'pot' | 'sensor' | 'project' | ...,  // URL 해시로 쓰임 (#blink)
  specs: [['Potentiometer','10 kΩ linear'], ['ADC','10-bit, 0–1023'], ...],
  params: [
    { key:'pot', part:'pot', label:'Knob position', type:'range', min:0, max:1023, step:1, value:620 },
    { key:'lamp', part:'lamp', type:'toggle', value:true },
    { key:'mode', part:'button', type:'choice', value:'hold',
      options:[{ value:'toggle', label:'Toggle', note:'...',
                 code:{ globals:'int last = LOW;\n...', logic:'  int now = digitalRead(BUTTON);\n...' } }] },
  ],
  code: `const int POT = A0;\n...void loop() { ... }`,   // 템플릿 (파라미터 자리 포함)
  callouts: [{ anchor:'part:pot' | 'pin:A0', icon, title, body, x, y, w, side, ... }],
}
```
- `type`은 `range`, `toggle`, `choice` 세 가지입니다. `choice` 옵션은 코드 조각(`globals`, `logic`)을 통째로 바꿉니다.
- 코드 패널은 템플릿에 현재 값을 채워 렌더링합니다. 파라미터는 `<button class="param" data-param="...">`로 표시되고, 누르면 해당 3D 부품이나 인스펙터로 이동합니다.
- 값이 바뀌면 새로 생긴 줄에 `is-new`, 바뀐 파라미터에 `is-flash` 표시를 붙이고 그 위치로 스크롤합니다.
- 문법 강조는 키워드 집합(`void int for if while Servo …`, `HIGH LOW INPUT …`)으로 직접 처리합니다.

### 2.2 실행 모델 (관찰 + 추정)
- 실행 버튼의 상태는 `idle` → `uploading` → `running` → 정지 순으로 바뀝니다. 시리얼 모니터에 "스케치 컴파일 중… / Arduino Uno에 업로드 중… / 업로드 완료."가 출력되는데, 연출일 뿐입니다.
- 수업 종류(`e === 'sensor' || e === 'project'` 같은 분기)마다 JS 동작 객체 `{ update(now, dt), stop() }`를 만듭니다.
  - **줄 강조 스크립트:** `[[문구 또는 함수, 지연, 시간], ...]`과 `{loop:true}`로 "지금 실행 중인 줄"을 시간에 맞춰 강조합니다. 예: `[() => lit ? 'digitalWrite(LED, HIGH)' : 'digitalWrite(LED, LOW)', 0, 260]`
  - **물리 모델 예시:**
    - 빛 센서: 램프 거리에서 0–1023 값을 구하고 ±6 노이즈를 더합니다. `n < threshold`이면 LED를 켭니다.
    - 온도: `t += (target - t) * (1 - exp(-dt/2200))`로 1차 지연을 줍니다. 200ms마다 읽고, 팬 PWM은 `on/off` 또는 `ramp(×32)`로 정합니다.
  - **핀 상태 표시:** `h('A0', 0..1, 'analog', '2.43 V')`, `h('D9', 0|1)`, `h('D6', duty, 'pwm')`처럼 핀 시각화와 전압 라벨을 갱신합니다.
  - **시리얼 출력:** `log(text)`이며 최근 40줄만 유지합니다. 3D 부품 위에는 떠 있는 라벨을 표시합니다.
- "코드 복사"는 현재 파라미터 값으로 완성한 실제 스케치를 복사합니다. 실제 보드에 올릴 수 있는 코드입니다.

### 2.3 이 방식의 장단점
| 장점 | 단점 |
|---|---|
| 번들이 작고 빠르며 백엔드가 필요 없음 | 사용자가 코드를 자유롭게 고칠 수 없음 (정해진 파라미터만 변경) |
| 수업마다 연출을 정교하게 다듬을 수 있음 (3D, 소리, 콜아웃) | 수업을 추가할 때마다 동작 모델을 손으로 작성해야 함 |
| 컴파일 오류 같은 혼란이 없어 초보자에게 맞음 | 표시되는 코드와 실제 동작이 어긋나도 감지되지 않음 |

## 3. 화면 구성 (관찰)

- **사이드 내비게이션:** 홈, 수업, 부품, 시뮬레이터, 설정, 언어
- **3D 캔버스:**
  - 조작: 드래그/WASD 이동, Q/E 회전, 스크롤 확대, R 초기화
  - 전류 흐름 보기(F)와 회로도 보기(C)를 켜고 끌 수 있습니다.
  - 부품 버튼과 설명 카드(`article`)를 3D 위치에 겹쳐 보여 줍니다.
- **진도:** 진행 막대와 "n/16"을 표시합니다. 시나리오에서는 2번 수업을 연 뒤 1/16이 되었습니다.
- **수업 정보 탭:** 개요, 핀 배치, 예제, 사양
- **직접 해 보기:** 코드 패널(펼치기, 복사, 실행/멈추기)과 크기를 조절할 수 있는 시리얼 모니터가 있습니다.
- **수업 목록 16개와 이전/다음 버튼:** URL 해시(`#blink`)로 수업을 지정합니다.
- **접근성:** ARIA 역할(tablist, toolbar, progressbar, live region)과 단축키 안내가 잘 갖춰져 있습니다. `prefers-reduced-motion`도 따릅니다.

## 4. 저장 키 (`localStorage`, 관찰)
| 키 | 값 |
|---|---|
| `learn-arduino:done` | 완료한 수업 id 배열 |
| `learn-arduino:settings` | `{labels, grid, autoRotate, sound, reducedMotion, flow, schematic}` 기본값: `true, true, false, true, (미디어쿼리), true, false` |
| `learn-arduino:values` | 수업별 파라미터 값 (400ms 디바운스 후 저장) |
| (이름 미확인) | 시리얼 콘솔 높이, 선택한 언어 |

## 5. 비슷한 앱을 만든다면: 권장 구조

```
src/
  main.ts                 # 부트스트랩, 라우팅 (언어 경로 + #lessonId)
  i18n/{en,ko,...}.ts     # 언어별 동적 import 청크
  lessons/
    types.ts              # Lesson, Param(range|toggle|choice), Callout
    blink.ts, button.ts…  # 데이터 + createBehavior(scene, values) => {update, stop}
  sim/
    runner.ts             # idle→uploading→running 상태 머신, rAF 루프
    script.ts             # 줄 강조 타임라인 [label|fn, delay, dur], loop
    pins.ts               # 핀 상태(digital/analog/pwm) → 시각화 이벤트
    serial.ts             # 시리얼 모니터 (최근 N줄 유지)
  scene/
    board.ts              # 절차적으로 만드는 UNO 보드 (Three.js)
    parts/*.ts            # LED, 저항, 포텐셔미터, 서보 …
    flow.ts, schematic.ts # 전류 흐름 / 회로도 오버레이
  ui/
    codePanel.ts          # 템플릿 렌더링, 파라미터 버튼, 문법 강조, diff 강조
    inspector.ts, tabs.ts, progress.ts, settings.ts
  store.ts                # localStorage 래퍼 (키 접두사, try/catch)
```

설계 결정 포인트:
1. **시뮬레이션 방식:** 참고 앱처럼 데이터 기반으로 직접 동작을 짤지, 실제 해석기를 넣을지 정해야 합니다. 실제 해석기 후보는 [avr8js](https://github.com/wokwi/avr8js)처럼 AVR을 그대로 에뮬레이션하는 방식이나 C 일부만 지원하는 인터프리터입니다. 자유롭게 코드를 고치게 하려면 해석기가 필요하지만, 그러면 컴파일러가 필요해 서버나 WASM이 있어야 합니다.
2. **3D:** Three.js로 직접 구성할지, React Three Fiber를 쓸지 정해야 합니다. 참고 앱은 프레임워크 없이 만들어 번들 874KB에 Three.js가 대부분을 차지합니다.
3. **i18n과 SEO:** 언어별 정적 HTML을 미리 렌더링하고 `hreflang`을 넣는 방식은 정적 호스팅(Vercel 등)에 잘 맞습니다.

## 6. 확인하지 못한 것
- 콘솔 높이와 언어를 저장하는 `localStorage` 키 이름(변수로 전달되어 정적으로 확인하지 못함)
- 16개 수업 각각의 동작 모델 상세 (센서, 온도, 빛 수업만 확인)
- 수업이 "완료"로 처리되는 정확한 조건
