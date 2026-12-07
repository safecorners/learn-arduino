# 아두이노 랩

3D 보드 위에서 회로를 보고, 값을 바꿔 가며 아두이노를 배우는 인터랙티브 수업 앱입니다.
Next.js(App Router), React, TypeScript, Three.js로 만들었습니다. 백엔드 API는 없고, 모든 페이지를 빌드할 때 미리 만들어 둡니다(정적 생성).

```bash
npm install
npm run dev        # 개발 서버 (http://localhost:3000)
npm run build      # 타입 검사 + 프로덕션 빌드 (.next/)
npm start          # 빌드한 앱 실행
npm run typecheck  # 타입 검사만
```

수업마다 주소가 있습니다: `/lessons/meet`, `/lessons/blink`, `/lessons/knob`, `/lessons/servo`. `/`는 첫 수업으로 이동합니다.

## 수업
1. **아두이노 만나기**: 보드의 각 부분(L LED, 마이크로컨트롤러, USB, 전원 잭, 핀, 리셋)을 가리키며 살펴보고, 예제 Blink(`LED_BUILTIN`)로 보드의 L LED를 깜빡여요. 브레드보드 없이 보드만 크게 보여 줘요.
2. **LED 깜빡이기**: `digitalWrite`, `delay`. 켜짐/꺼짐 시간과 LED 색을 바꿀 수 있어요.
3. **노브로 밝기 조절**: `analogRead`, `analogWrite`(PWM). 노브 위치, 밝기 조절과 켜기/끄기 모드, 기준값을 바꿀 수 있어요.
4. **서보모터 움직이기**: `Servo.h`, `attach`, `write`. 예제 Sweep으로 서보 팔을 왔다 갔다 해요. 시작/끝 각도와 속도를 바꿀 수 있고, 실행하면 팔이 돌면서 각도판에 지금 각도가, 신호선에는 펄스가 흘러가는 모습이 보여요. 브레드보드 없이 점퍼선 3개로 보드에 바로 연결해요.

회로가 있는 수업에는 **배선 · 핀 배치** 탭이 있어요. 전선마다 보드 핀, 선 색, 연결할 곳을 보여 주고, 줄을 누르면 3D 화면에서 그 핀을 가리켜요.

## 구조
```
src/
  app/         Next.js 라우트: 루트 레이아웃, /lessons 레이아웃(화면 틀), /lessons/[id] 페이지(주소와 메타데이터)
  components/  React 컴포넌트: Lab(화면 전체), Workbench(수업 패널과 시뮬레이션 연결), 코드 패널, 실험 값, 배선 표, 시리얼 모니터, 핀 표시
  lessons/     수업 데이터(설명, 파라미터, 코드 템플릿)와 동작 모델(mount → Rig)
  sim/         실행 상태 머신(Runner), 시간 예약(Timeline)
  scene/       Three.js 장면(Stage), 보드, 브레드보드, LED, 저항, 노브, 서보, 전선, 안내 표시(callout), 윤곽선 후처리(OutlinePass)
  lib/         코드 템플릿 해석과 문법 강조(sketch), 작은 상태 저장소(store), localStorage 저장(persist)
scripts/extract-board.mjs   공식 보드 설계 파일 → src/scene/uno-layout.json
vendor/arduino-uno-r3/      Arduino UNO R3 EAGLE 보드 파일 (CC BY-SA 4.0)
```

React는 화면(UI)만 그리고, 3D 장면과 시뮬레이션(`scene/`, `sim/`, `lessons/`)은 React를 모르는 일반 TypeScript 모듈입니다.
- `Lab`은 `/lessons` 레이아웃에 있어서 수업을 옮겨도 다시 만들어지지 않습니다. 그래서 3D 장면(WebGL)은 한 번만 만들고, 주소의 수업 id가 바뀌면 `Workbench`만 새로 만듭니다.
- 시리얼 로그, 핀 상태, 실행 줄처럼 자주 바뀌는 값은 작은 저장소(`lib/store.ts`)에 담아서, 그 값을 보여 주는 컴포넌트만 다시 그립니다.
- 실험 값과 진도는 localStorage(`arduino-lab:values`, `arduino-lab:done`)에 저장합니다. 서버에서 그린 화면과 어긋나지 않게 `useSyncExternalStore`로 읽습니다.

## 렌더링
- **보드:** Arduino UNO R3 공식 EAGLE 설계 파일에서 기판 외곽선, 고정 구멍, 부품 위치, 패드, 배선, 비아, 실크스크린을 뽑아 실측 배치로 그립니다. 부품 생김새는 교육용 일러스트에 맞게 단순화했고, 상표(이름, 로고)는 넣지 않았습니다.
  보드 파일이 바뀌면 `node scripts/extract-board.mjs`로 다시 만듭니다.
- **윤곽선:** `OutlinePass`가 화면 기반 후처리로 그립니다. 법선과 깊이를 한 번 렌더링하고, 색 장면을 MSAA로 그린 뒤, 셰이더가 실루엣, 깊이 계단, 법선 꺾임을 찾아 잉크 선을 입힙니다. 배경(그라데이션과 점 격자)도 이 셰이더가 그립니다.
  빛 번짐처럼 선을 그리면 안 되는 물체는 `FX_LAYER`에 둡니다.
- **카메라와 조명:** 정사영 카메라, RoomEnvironment 환경광, VSM 부드러운 그림자, Neutral 톤 매핑을 씁니다.

## 라이선스와 출처
보드 배치 데이터(`vendor/arduino-uno-r3`, `src/scene/uno-layout.json`)는 [Arduino UNO R3 설계 파일](https://docs.arduino.cc/hardware/uno-rev3/)에서 파생되었고 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)을 따릅니다.
Arduino는 Arduino SA의 상표이며, 이 프로젝트는 Arduino와 관련이 없습니다.

시뮬레이터는 C 코드를 해석하지 않습니다. 각 수업의 `mount()`가 파라미터 값으로 핀, 3D 부품, 시리얼 출력, 실행 줄 강조를 직접 만듭니다.
"복사" 버튼은 현재 값이 채워진, 실제 보드에 올릴 수 있는 스케치를 복사합니다.

### 수업 추가하기
1. `src/lessons/<id>.ts`에 `Lesson` 객체를 만듭니다.
   - `tips`: 도움말 목록. 백틱(`` ` ``)으로 감싼 부분은 코드로 보여 줍니다.
   - `params`: 슬라이더(`range`), 켜기/끄기(`toggle`), 선택(`choice`, 옵션마다 `code` 조각 가능)
   - `code`: `{{key}}` 자리표시자가 들어간 템플릿
   - `view`: `'board'`면 보드만 크게, `'direct'`면 브레드보드 없이 보드와 부품을, 생략하면 보드와 브레드보드를 함께 보여 줘요.
   - `wiring`(선택): 배선 탭에 보여 줄 전선 목록(`pin`, `to`, `color`, `colorName`, `note`)과 부품 커넥터 그림
   - `constrain(values, changed)`(선택): 서로 맞물린 값을 고쳐요 (예: 시작 각도 < 끝 각도).
   - `mount(stage, values)`: 부품과 전선을 배치하고 `{ setValues, start, update, stop, dispose }`를 반환합니다.
     실제 부품은 `stage.lessonGroup`에, 각도판이나 이름표 같은 안내 표시는 `stage.overlay`에 넣어요 (윤곽선 없이 맨 위에 그려요).
2. `src/lessons/index.ts`의 목록에 추가합니다. `/lessons/<id>` 주소와 페이지 제목, 설명은 자동으로 만들어집니다.

참고한 앱의 분석은 `docs/reference-app-analysis.md`에 있습니다.
