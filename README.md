# 아두이노 랩

3D 보드 위에서 회로를 보고, 값을 바꿔 가며 아두이노를 배우는 인터랙티브 수업 앱입니다.
Next.js(App Router), React, TypeScript, Three.js로 만들었습니다. 백엔드 API는 없고, 모든 페이지를 빌드할 때 미리 만들어 둡니다(정적 생성).

```bash
npm install
npm run dev        # 개발 서버 (http://localhost:3000)
npm run build      # 타입 검사 + 프로덕션 빌드 (.next/)
npm start          # 빌드한 앱 실행
npm run typecheck  # 타입 검사만
npm test           # 테스트 (vitest, WebGL 없이 실행)
npm run check      # 타입 검사 + 테스트 + 빌드
```

수업마다 주소가 있습니다: `/lessons/<id>` (예: `/lessons/circuit`, `/lessons/blink`). `/`는 첫 수업으로 이동합니다.

## 수업
수업은 일차별 묶음으로 나뉘어 있습니다. `10days-arduino` 수업의 단계를 하나씩 3D 실습으로 옮기고 있고, 옮기는 순서와 현황은 [docs/TASKS.md](docs/TASKS.md)에 있습니다.

**1일차 · 회로와 첫 업로드**
1. **전기가 흐르는 길 만들기** (`circuit`): 코드 없이 LED를 켜요. USB 전원을 켜고 끄고, 5V 선이나 GND 선을 빼 보면서 닫힌 회로를 확인해요. 스케치가 없는 수업이에요.
2. **내 첫 코드 업로드하기** (`meet`): 첫 스케치(`LED_BUILTIN`)로 보드의 L LED를 깜빡여요. 보드의 각 부분(L LED, 마이크로컨트롤러, USB, 전원 잭, 핀, 리셋)도 가리키며 살펴봐요.
3. **깜빡이는 속도 바꾸기** (`blink`): `delay`의 켜짐/꺼짐 시간을 따로 바꿔요. 브레드보드 보기에서는 13번 핀에 LED를 하나 더 달고 색을 고를 수 있어요.

**2일차 · 코드로 신호등 켜기**
1. **빨간불부터 제어하기** (`traffic-red-blink`): 신호등의 R을 11번 핀에 잇고 `digitalWrite`로 켜고 꺼요. 켜져 있는 시간과 꺼져 있는 시간을 따로 바꿀 수 있어요.
2. **세 가지 불빛에 순서 주기** (`traffic-sequence`): 빨강 → 초록 → 노랑 순서로 한 번에 하나씩 켜요. "초록불 끄는 줄"을 빼고 실행해서, 끄지 않으면 어떻게 되는지 볼 수 있어요.
3. **나만의 신호 패턴 만들기** (`traffic-pattern`): 켜지는 순서, 불빛마다의 시간, 모두 쉬는 시간을 고르면 그대로 스케치가 만들어져요. 원본 수업에는 스케치가 없는 단계예요.

**3일차 · PWM과 숨쉬는 LED**
1. **숫자로 밝기 조절하기** (`pwm-brightness`): `analogWrite`에 0~255의 값을 주어 빨간불의 밝기를 정해요. 값을 바꾸면 바로 밝기가 바뀌고, 핀 표시에 값과 켜져 있는 시간의 비율이 나와요.
2. **조금씩 밝아지는 빛 만들기** (`pwm-fade-up`): `for`문이 밝기를 0부터 255까지 5씩 올려요. 한 단계마다 기다리는 시간과 다 밝아진 뒤 쉬는 시간을 바꿀 수 있어요.
3. **숨쉬는 LED 완성하기** (`pwm-breathe`): 밝아지는 반복문 뒤에 어두워지는 반복문을 이어요. 두 반복문의 기다리는 시간을 따로 바꿔 호흡의 리듬을 만들어요.

**4일차 · 조도센서로 빛 읽기**
1. **조도센서의 값 읽기** (`light-sensor-read`): `analogRead`로 A0의 값을 읽어 `Serial.print`/`Serial.println`으로 보내요. 3D 화면의 가림판을 끌어 센서를 가리면 `light:690`이던 값이 작아져요. 읽는 간격을 바꿀 수 있어요.
2. **밝을 때와 어두울 때 비교하기** (`light-measure`): 같은 스케치로 교실, 가렸을 때, 손전등, 창가의 값을 여러 번 읽어요. 읽은 값이 "측정 기록" 표에 상황별로 모이고, 내가 정한 기준값이 두 범위 사이에 있는지 알려 줘요.

**5일차 · 조건문과 스마트 가로등** (세 수업 모두 조도센서 A0와 신호등의 빨간불 D11을 함께 이어요)
1. **측정값과 배선 다시 확인하기** (`smart-light-measure`): 빨간불은 꺼 둔 채로 센서값만 다시 읽어요. 주변 밝기와 가림판을 바꾸며 읽은 값이 "측정 기록" 표에 모여요.
2. **내가 쓸 조건 정하기** (`smart-light-condition`): 기준값과 부등호(`<`, `>`)를 고르면 그 `if`/`else`가 들어간 스케치가 만들어져요. 실행해서 가리면 켜지는지 보고, 측정 기록이 기준값이 두 범위 사이에 있는지 알려 줘요.
3. **스스로 켜지는 가로등 만들기** (`smart-streetlight`): 센서값이 기준값보다 작으면 빨간불을 켜요. 가리면 켜지고, 치우면 꺼지고, 손전등을 비춰도 꺼진 채인지 확인해요. 기준값과 부등호를 바꾸면 반대로 도는 가로등이나 기준 근처에서 흔들리는 불빛을 만들어 볼 수 있어요.

**더 해 보기** (선택 활동이라 진도에 넣지 않아요)
1. **노브로 밝기 조절** (`knob`): `analogRead`, `analogWrite`(PWM). 노브 위치, 밝기 조절과 켜기/끄기 모드, 기준값을 바꿀 수 있어요.
2. **서보모터 움직이기** (`servo`): `Servo.h`, `attach`, `write`. 예제 Sweep으로 서보 팔을 왔다 갔다 해요. 실행하면 팔이 돌면서 각도판에 지금 각도가, 신호선에는 펄스가 흘러가는 모습이 보여요.

화면은 위쪽 바, 수업 목록, 3D 화면, 수업 패널로 되어 있어요.
- **위쪽 바**: 가운데에 지금 수업(`5일차 · 3/3`과 제목)과 "이전", "다음"이 있어요. 목록을 접어도, 좁은 화면에서도 여기서 수업을 옮겨 가요.
- **수업 목록 접기**: 위쪽 바 왼쪽의 ☰ 단추를 누르면 목록이 좁은 레일로 줄고 3D 화면이 그만큼 넓어져요. 레일에는 지금 일차의 수업 번호가 남아요.
- **수업 패널 접기**: 3D 화면 오른쪽 가장자리의 단추를 누르면 패널이 접혀요. 접어도 스케치는 계속 실행돼요.
- 접은 상태는 브라우저에 남아서, 새로 고치거나 수업을 옮겨도 그대로예요.

수업 패널에는 탭이 있어요.
- **배선 · 핀 배치**: 전선마다 보드 핀, 선 색, 연결할 곳을 보여 주고, 줄을 누르면 3D 화면에서 그 핀을 가리켜요.
- **확인**: 원본 수업의 "직접 확인했나요?" 항목이에요. 체크는 브라우저에 남아요.

회로를 선언한 수업은 3D 화면 아래의 **모듈 | 브레드보드** 단추로 보기를 바꿀 수 있어요. 모듈 보기는 수업 키트의 모듈을 보드에 바로 잇고, 브레드보드 보기는 같은 회로를 낱개 부품으로 꾸며요. 스케치는 두 보기에서 같아요.
신호등은 브레드보드 보기에서 불빛마다 LED와 220Ω 저항을 꽂고, 저항의 한쪽 다리를 GND 레일(−)에 모아요. 그래서 불빛이 셋이어도 GND로 가는 점퍼선은 하나예요.

핀 표시(3D 화면 왼쪽 위)는 스케치가 다루는 핀의 상태를 보여 줘요. `analogWrite`로 쓴 핀은 `PWM 100 · 39%`처럼 값과 켜져 있는 시간의 비율이 나오고, 막대가 켜진 구간과 꺼진 구간이 번갈아 나오는 무늬가 돼요.
스케치 창은 창보다 긴 줄을 옆으로 넘기지 않고 줄을 바꿔 보여 줘요. 이어지는 줄은 줄 번호 없이 들여 써 있어요. "복사"한 스케치에는 이 줄바꿈이 들어가지 않아요.

시리얼 모니터에는 스케치가 `Serial`로 보낸 글이 그대로 나오고, 머리에 `Serial.begin()`의 통신 속도(`115200 baud`)가 보여요. `Serial`을 쓰지 않는 스케치는 실제 모니터에 아무것도 보내지 않아서, 그 창은 핀이 바뀐 것을 적는 "실행 기록"이 돼요.
3D 화면의 부품 가운데 끌 수 있는 것(조도센서의 가림판)은 마우스를 올리면 이름표가 뜨고, 끄는 동안에는 시점이 움직이지 않아요. 끈 만큼 실험 값이 바뀌어서, 키보드로는 실험 값의 슬라이더로 같은 조작을 해요.

진도는 선택 활동을 뺀 수업으로 세요. 스케치가 있는 수업은 한 번 실행하면, 스케치가 없는 수업은 확인 항목을 모두 체크하면 끝이에요.

## 구조
```
src/
  app/         Next.js 라우트: 루트 레이아웃, /lessons 레이아웃(화면 틀), /lessons/[id] 페이지(주소와 메타데이터)
  components/  React 컴포넌트: Lab(화면 전체와 위쪽 바, 접기), LessonNav(일차별 목록과 접힌 레일), Workbench(수업 패널과 시뮬레이션 연결),
               수업 정보 탭(개요, 배선 표, 확인 체크), 실험 값, 측정 기록, 코드 패널, 시리얼 모니터, 핀 표시, 보기 전환
  lessons/     수업 묶음(day1/, day2/, day3/, day4/, day5/, extra/ …)과 수업 데이터(설명, 파라미터, 코드 템플릿, 확인 항목), 동작
               __fixtures__/sketches/: 원본 수업의 스케치 (기본값을 채운 코드와 비교하는 테스트용)
  circuit/     회로 선언: 장치(devices/), 배선 계획(plan), 브레드보드 회로 검사(netlist),
               실행(runtime), 3D 조립(assemble), 보기(views)
  sim/         실행 상태 머신(Runner), 스케치를 옮겨 쓰는 도우미(program), 가상 시계(clock), 시간 예약(Timeline)
  scene/       Three.js 장면(Stage), 보드, 브레드보드와 격자(grid), LED, 저항, 노브, 서보, 전선,
               키트 모듈(modules), 낱개 부품과 가림판(discrete), 부품 끌기(pointer), 안내 표시(callout),
               윤곽선 후처리(OutlinePass)
  lib/         코드 템플릿 해석과 문법 강조(sketch), 완료 판정과 진도(progress), 핀 표시의 글(pin-state),
               측정 기록(measure), 작은 상태 저장소(store), localStorage 저장(persist), 화면 틀(layout), 수업 주소(routes)
scripts/extract-board.mjs   공식 보드 설계 파일 → src/scene/uno-layout.json
scripts/sync-sketches.mjs   원본 수업 문서의 스케치 → src/lessons/__fixtures__/sketches/
vendor/arduino-uno-r3/      Arduino UNO R3 EAGLE 보드 파일 (CC BY-SA 4.0)
openspec/                   변경 제안과 스펙 (OpenSpec). 일차마다 변경 하나
docs/TASKS.md               수업 이관 작업 현황
docs/10days-arduino/        원본 수업 문서 (1~9일차 MDX, 부품 도감). 그대로 복사한 것이라 여기서는 고치지 않음
```

React는 화면(UI)만 그리고, 3D 장면과 시뮬레이션(`scene/`, `sim/`, `lessons/`, `circuit/`)은 React를 모르는 일반 TypeScript 모듈입니다.
- `Lab`은 `/lessons` 레이아웃에 있어서 수업을 옮겨도 다시 만들어지지 않습니다. 그래서 3D 장면(WebGL)은 한 번만 만들고, 주소의 수업 id가 바뀌면 `Workbench`만 새로 만듭니다.
- 시리얼 로그, 핀 상태, 실행 줄처럼 자주 바뀌는 값은 작은 저장소(`lib/store.ts`)에 담아서, 그 값을 보여 주는 컴포넌트만 다시 그립니다.
- 실험 값, 실행해 본 수업, 확인 체크, 회로 보기, 화면 틀(목록과 패널을 접었는지)은 localStorage(`arduino-lab:values`, `arduino-lab:done`, `arduino-lab:checks`, `arduino-lab:view`, `arduino-lab:layout`)에 저장합니다. 서버에서 그린 화면과 어긋나지 않게 `useSyncExternalStore`로 읽습니다.
- 회로를 선언한 수업은 선언 하나(`circuit`)에서 3D 전선과 배선 표가 함께 나옵니다(`circuit/plan.ts`). 그래서 둘이 어긋나지 않습니다.

## 테스트
`npm test`는 Node에서 돌고 WebGL이 필요 없습니다. 장치와 수업의 동작은 3D 부품 없이도 실행되기 때문입니다.
- 수업 목록: id가 겹치지 않고, 예전 id와 주소가 그대로인지
- 스케치: 자리표시자가 모두 채워지고, 기본값을 채운 코드가 원본 `.ino`와 글자 하나까지 같은지
- 원본 수업 문서(`docs/10days-arduino/`): 수업의 제목, 꼬리표, 확인 항목이 문서의 단계와 같고, 비교용 스케치가 문서에 실린 스케치와 같은지
- 회로: 전선이 실제 보드 핀에 하나씩 꽂히고, 브레드보드 회로에 없는 구멍, 겹친 구멍, 단락, 뜬 다리가 없는지
- 실행: 가상 시간으로 돌렸을 때 핀이 스케치대로 바뀌고, 강조하는 줄이 스케치에 있는지
- 화면: 색 토큰의 글자색과 바탕색이 4.5:1 이상으로 대비되는지, 저장된 화면 틀이 깨져 있어도 읽히는지

원본 수업 문서는 `docs/10days-arduino/`에 있습니다. 원본이 바뀌면 그 문서를 다시 복사하고 `node scripts/sync-sketches.mjs <일차>`로 비교용 스케치를 다시 뽑습니다.

## 렌더링
- **보드:** Arduino UNO R3 공식 EAGLE 설계 파일에서 기판 외곽선, 고정 구멍, 부품 위치, 패드, 배선, 비아, 실크스크린을 뽑아 실측 배치로 그립니다. 부품 생김새는 교육용 일러스트에 맞게 단순화했고, 상표(이름, 로고)는 넣지 않았습니다.
  보드 파일이 바뀌면 `node scripts/extract-board.mjs`로 다시 만듭니다.
- **윤곽선:** `OutlinePass`가 화면 기반 후처리로 그립니다. 법선과 깊이를 한 번 렌더링하고, 색 장면을 MSAA로 그린 뒤, 셰이더가 실루엣, 깊이 계단, 법선 꺾임을 찾아 잉크 선을 입힙니다. 배경(종이색 그라데이션과 모눈)도 이 셰이더가 그립니다.
  빛 번짐처럼 선을 그리면 안 되는 물체는 `FX_LAYER`에 둡니다.
- **카메라와 조명:** 정사영 카메라, RoomEnvironment 환경광, VSM 부드러운 그림자, Neutral 톤 매핑을 씁니다.

## 라이선스와 출처
보드 배치 데이터(`vendor/arduino-uno-r3`, `src/scene/uno-layout.json`)는 [Arduino UNO R3 설계 파일](https://docs.arduino.cc/hardware/uno-rev3/)에서 파생되었고 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)을 따릅니다.
Arduino는 Arduino SA의 상표이며, 이 프로젝트는 Arduino와 관련이 없습니다.

시뮬레이터는 C 코드를 해석하지 않습니다. 수업마다 스케치의 동작을 직접 옮겨 적고, 그 동작이 핀, 3D 부품, 시리얼 출력, 실행 줄 강조를 만듭니다.
"복사" 버튼은 현재 값이 채워진, 실제 보드에 올릴 수 있는 스케치를 복사합니다.

### 수업 추가하기
수업은 두 가지 방식으로 만듭니다. 새 수업은 회로를 선언하는 방식(`circuitLesson`)을 씁니다.

1. `src/lessons/<묶음>/<id>.ts`에 수업을 만듭니다. 두 방식이 함께 쓰는 항목은 이렇습니다.
   - `id`, `title`, `tag`(주제 꼬리표), `optional`(선택 활동), `summary`
   - `tips`: 도움말 목록. 백틱(`` ` ``)으로 감싼 부분은 코드로 보여 줍니다.
   - `checks`: 확인 항목(`id`, `label`). `source`: 원본 수업의 일차, 단계, 스케치 파일 이름
   - `params`: 슬라이더(`range`), 켜기/끄기(`toggle`), 선택(`choice`, 옵션마다 `code` 조각 가능). `view`를 적으면 그 보기에서만, `showIf`를 적으면 다른 값이 정해진 값일 때만 보여요.
     `code` 조각 안에 다시 `{{key}}`를 둘 수 있어요. 줄을 넣고 빼거나(`day2/traffic-sequence.ts`), 묶음의 순서를 바꾸는(`day2/traffic-pattern.ts`) 스케치를 이렇게 만들어요.
   - `code`(선택): `{{key}}` 자리표시자가 들어간 템플릿. 없으면 스케치 없는 수업이에요.
   - `derive(values)`(선택): 템플릿에만 쓰는 값을 만들어요 (예: 주석에 적는 초 단위 시간).
   - `constrain(values, changed)`(선택): 서로 맞물린 값을 고쳐요 (예: 시작 각도 < 끝 각도).
2. **회로를 선언하는 수업** (`circuitLesson({...})`, 예: `day1/blink.ts`, `day1/circuit.ts`)
   - `circuit`: 장치 선언. 예: `{ lamp: trafficLight({ r: 'D11', y: 'D12', g: 'D13' }) }`, `{ led: led({ pin: 'D13' }) }`.
     장치를 여럿 선언하면 한 회로에 함께 놓여요. 예: `{ sensor: lightSensor({ ao: 'A0' }), lamp: trafficLight({ r: 'D11' }, { at: 14 }) }` (`day5/circuit.ts`).
     3D 부품, 점퍼선, 배선 표가 이 선언에서 만들어져요.
   - `views`(선택): 지원하는 보기. 처음 것이 기본 보기예요 (생략하면 모듈, 브레드보드).
   - `program(ctx)`: 동작. 스케치가 있으면 `createProgram(ctx, { *setup(a) {…}, *loop(a) {…} })`로 스케치를 한 줄씩 옮겨 적어요.
     `a.line('코드 조각')`으로 실행 줄을 알리고, `yield* a.delay(ms, 'delay(', 몇 번째)`로 기다리고, 장치는 `ctx.devices.led.set(true)`(digitalWrite)나 `ctx.devices.led.pwm(100)`(analogWrite)처럼 다뤄요.
     `for`문도 제너레이터 안에 스케치와 같은 모양으로 적어요 (`day3/pwm-fade-up.ts`).
     시리얼 출력은 `a.serial.begin(115200)`, `a.serial.print('light:')`, `a.serial.println(value)`로 적어요 (`day4/sketch.ts`). `a.log()`는 `Serial`이 없는 스케치의 실행 기록에만 써요.
     스케치가 없으면 `{ setValues(values) {…} }`만 돌려줘도 돼요.
   - `measure`(선택): 시리얼로 읽은 값을 상황별로 모으는 측정 기록 표 (`day4/light-measure.ts`).
   - 새 장치는 `src/circuit/devices/`에 만들어요: `footprint(view)`(점퍼선과 브레드보드 구멍, 순수 데이터), `create(env)`(3D 없이 동작하는 조작), `build(view, env)`(3D 부품).
     3D에서 끌 수 있는 부품은 `build()`에서 `env.draggable({ object, label, drag(delta) })`로 등록하고, 끈 양을 `env.setValue(key, value)`로 실험 값에 반영해요 (`devices/light-sensor.ts`).
3. **장면을 직접 만드는 수업** (`SceneLesson`, 예: `day1/meet.ts`, `extra/servo.ts`)
   - `view`: `'board'`면 보드만 크게, `'direct'`면 브레드보드 없이 보드와 부품을, 생략하면 보드와 브레드보드를 함께 보여 줘요.
   - `wiring`(선택): 배선 탭에 보여 줄 전선 목록(`pin`, `to`, `color`, `colorName`, `note`)과 부품 커넥터 그림
   - `mount({ stage, values, setValue })`: 부품과 전선을 배치하고 `{ setValues, start, update, stop, dispose }`를 반환합니다.
     실제 부품은 `stage.lessonGroup`에, 각도판이나 이름표 같은 안내 표시는 `stage.overlay`에 넣어요 (윤곽선 없이 맨 위에 그려요).
4. 그 묶음의 `index.ts`에 있는 `lessons`에 추가합니다 (새 묶음이면 `src/lessons/index.ts`의 `units`에도). `/lessons/<id>` 주소와 페이지 제목, 설명은 자동으로 만들어집니다.
5. 원본 수업(`docs/10days-arduino/day-NN.mdx`)에서 옮긴 수업이면 `source`에 일차와 단계를 적고, 스케치가 있으면 `node scripts/sync-sketches.mjs <일차>`로 비교용 파일을 뽑은 뒤 `npm test`로 확인합니다.

참고한 앱의 분석은 `docs/reference-app-analysis.md`에 있습니다.
