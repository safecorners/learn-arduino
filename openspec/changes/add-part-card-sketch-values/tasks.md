# Tasks

## 1. 값의 짝

- [ ] 1.1 `src/lessons/types.ts`의 `ParamBase`에 `pair`를 더하고, `src/lib/controls.ts`의 `routeParams()`가 짝인 값을 `sketch`와 화면에 있는 첫 부품의 `byPart`에 함께 넣게 한다. `controls.test.ts`에서 짝인 부품이 있을 때, 없을 때, 배열일 때, 3D 화면을 쓸 수 없을 때를 확인한다.
- [ ] 1.2 `ParamControl`의 id를 자리에 따라 나눈다(패널 `param-<key>`, 조작 카드 `card-param-<key>`). 한 화면에 같은 id가 둘 생기지 않는지 브라우저에서 `document.querySelectorAll('[id]')`로 확인한다.
- [ ] 1.3 조작 카드의 "기본값"이 카드에 보이는 값을 모두 되돌리고, "스케치 값"의 "기본값"은 "스케치 값"의 값을 되돌리게 한다. 코드의 값 단추는 "스케치 값"에 있는 값이면 패널의 조절기로 간다. 브라우저에서 두 "기본값"과 값 단추를 확인한다.
- [ ] 1.4 한쪽 조절기를 바꾸면 다른 쪽 조절기와 코드가 함께 바뀌고, 실행 중에 카드에서 바꿔도 스케치가 멈추지 않는지 브라우저에서 확인한다(`servo`).

## 2. 수업에 짝 적기

- [ ] 2.1 설계의 표대로 1~3일차와 8일차의 LED · 신호등 값에 `pair`를 적는다(`meet`, `blink`, `traffic-*`, `pwm-*`, `millis-interval-blink`, `millis-traffic-*`).
- [ ] 2.2 4~6일차: 조도센서의 읽는 간격, 가로등의 기준값과 부등호(신호등), 버튼의 읽는 간격 · `PRESSED` · 디바운싱 시간.
- [ ] 2.3 7일차와 9일차, 더 해 보기: 초음파 센서의 측정 간격, 능동부저, 서보, 문이 열려 있는 시간, `parking-light`의 두 기준 거리, `knob`의 기준값.
- [ ] 2.4 `millis-concept`의 불을 켠 시각과 기다릴 시간을 시간 띠(`clock`)와 짝짓는다. 시간 띠의 카드에 세 값이 있고 수업 패널의 두 값이 그대로인지 확인한다.
- [ ] 2.5 `src/lessons/lessons.test.ts`에 모든 수업에 대한 확인을 더한다: `pair`로 적은 부품이 그 수업의 어느 보기에든 있고, `on`과 `pair`를 함께 적지 않았고, 설계의 표와 수업별 `byPart`가 같다. 카드에 두지 않기로 한 값(`greenOff`, `order`, `rest`, `mapTo`, `mode`, `millis-elapsed-time`의 값)이 `byPart`에 없는지도 본다.

## 3. 서보 각도의 맞물림

- [ ] 3.1 `src/lessons/day7/servo-test.ts`에 `constrain`을 더하고 `day7.test.ts`에서 스펙의 다섯 경우(작은 각도를 가운데보다 크게, 끝까지, 큰 각도를 가운데보다 작게, 가운데를 밖으로, 기본값)를 확인한다.
- [ ] 3.2 브라우저에서 서보 카드와 "스케치 값" 양쪽에서 각도를 끌 때 세 값이 함께 움직이고 각도판의 칠한 범위가 뒤집히지 않는지 확인한다.

## 4. 전체 확인과 문서

- [ ] 4.1 `npm run check`와 `openspec validate --all`이 통과한다.
- [ ] 4.2 Playwright로 스펙의 시나리오를 확인한다: `servo`, `active-buzzer`, `smart-streetlight`, `parking-alarm`, `servo-gate`, `button-toggle-debounce`, `blink`(두 보기), `traffic-sequence`, `millis-elapsed-time`, `millis-concept`, `parking-light`. 폭 1440px과 390px에서 카드가 화면을 넘지 않는지 본다.
- [ ] 4.3 `docs/TASKS.md`의 변경 표와 "화면" 목록, `README.md`의 조작 카드 설명을 고치고 스크린샷을 `docs/screenshots/part-card-values/`에 둔다.
