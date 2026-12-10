# Design

- 수업은 `circuitLesson`입니다. 회로는 `lamp: trafficLight({ r: 'D11', y: 'D12', g: 'D13' }, { at: 14 })`, `sonar: sonar({ trig: 'D2', echo: 'D3' }, { at: 5, spot: [54, 72] })`입니다.
  - `lamp`를 먼저 적습니다. `planWiring`이 GND 핀을 적힌 순서대로 나눠 주므로 신호등이 D13 옆의 GND(GND.1)를, 센서가 5V 옆의 GND(GND.2)를 씁니다.
  - 5V가 필요한 장치는 센서 하나라서 후방감지기와 달리 전원 레일(`powerRail`)이 없습니다. 모듈 보기는 보드와 부품을 바로 잇는 화면(`direct`)입니다.
  - 모듈 보기에서 센서는 보드의 오른쪽 앞(`spot: [54, 72]`)에 세웁니다. 신호등 모듈(보드 오른쪽 뒤)과 보드의 어느 부분도 가리지 않는 자리를 브라우저에서 여섯 곳 찍어 보고 골랐습니다.
  - 브레드보드 보기에서 센서는 5~8번 칸, LED와 저항은 14번 칸부터입니다.
- 7일차의 것을 그대로 씁니다: `TRIG_PIN`, `ECHO_PIN`, `DISTANCE`, `TARGET`, `TEMPERATURE`, `INTERVAL`, `pulse`, `distanceOf`, `sendDistance`. 불빛의 핀과 이름은 2일차의 `LIGHTS`입니다. 2일차의 `write()`는 실행 기록에 줄을 남기는데(`a.log`), 이 수업은 시리얼 모니터를 쓰므로 쓰지 않습니다.
- 조건식은 `lightFor(values, distance)` 하나에 둡니다(테스트가 경계를 이 함수로 확인). 스케치의 `if (distance < nearDistance)` … `else if (distance < farDistance)` … `else`와 같은 순서입니다.
- 실행 줄: 같은 `digitalWrite(…, LOW)` 줄이 응답 없음 가지에 한 번, 다른 두 불빛의 가지에 한 번씩 나옵니다. `show()`가 가지에 맞는 줄(`nth`)을 계산합니다: 응답 없음은 0번째, 그 밖에는 `1 + (앞선 가지 가운데 그 불빛을 끄는 가지의 수)`. 테스트가 네 가지에서 강조한 줄이 모두 그 가지의 중괄호 안에 있는지 확인합니다.
- `constrain`: `nearDistance < farDistance`가 아니면, `farDistance`를 바꿨을 때는 `nearDistance = farDistance - 1`, 아니면 `farDistance = nearDistance + 1`. 두 값의 범위(5~45, 10~50)가 밀린 값을 늘 담습니다.
- 스케치의 주석에는 기준 거리의 숫자를 적지 않습니다(스펙 `sketch-simulation`의 "값을 따라가는 주석": 값이 바뀌어도 주석이 틀리지 않게).
- 초록불이 13번 핀이라 보드의 L LED가 함께 켜집니다(2일차와 같음). 도움말에 적습니다.
- 원본 수업에 없는 수업이라 `source`가 없고, 원본 스케치와 같은지 보는 테스트의 대상이 아닙니다.
- 라우트 코드는 바뀌지 않습니다. `/lessons/parking-light`는 수업 목록(`generateStaticParams`)에서 만들어집니다.
