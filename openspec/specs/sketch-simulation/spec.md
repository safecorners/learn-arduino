# sketch-simulation Specification

## Purpose

수업의 아두이노 스케치를 보여 주고, 스케치 값과 부품의 값을 채워 실행하는 모습을 3D 화면과 실행 줄, 핀 표시로 보여 주고, 실제 보드에 올릴 수 있는 스케치를 복사하게 한다.

## Requirements

### Requirement: 원본과 같은 스케치
원본 수업에서 옮겨 온 수업의 스케치는, 실험 값이 기본값일 때 원본 `.ino` 파일과 주석까지 같아야 한다(MUST).

#### Scenario: 기본값의 스케치
- **WHEN** 원본 스케치가 있는 수업을 기본값으로 연다
- **THEN** 스케치가 원본 `.ino` 파일의 내용과 같다

### Requirement: 올릴 수 있는 스케치 복사
"복사"는 지금 실험 값이 채워진 스케치 전체를 클립보드에 넣어야 한다(MUST). 복사한 글에는 자리표시자가 남아 있지 않아야 한다(MUST).

#### Scenario: 값을 바꾼 뒤 복사
- **WHEN** `/lessons/blink`에서 켜져 있는 시간을 500으로 바꾸고 "복사"를 누른다
- **THEN** 클립보드의 스케치에 `delay(500);`이 들어 있고 `{{`가 없다

### Requirement: 값을 따라가는 주석
스케치의 주석이 실험 값에서 나온 수를 말할 때, 그 수는 값이 바뀌면 함께 바뀌어야 한다(MUST).

#### Scenario: 초 단위 주석
- **WHEN** `/lessons/blink`에서 켜져 있는 시간을 500으로 바꾼다
- **THEN** 그 줄의 주석이 "0.5초 켜진 상태로 기다리기"가 된다

### Requirement: 실행 줄과 핀 표시
스케치를 실행하면 코드가 적힌 순서와 시간대로 동작해야 한다(MUST). 지금 실행 중인 줄이 강조되고, 핀의 상태가 핀 표시에 나오며, 3D 부품이 그 상태를 따른다. 강조되는 줄은 항상 스케치에 있는 줄이다.

#### Scenario: delay만큼 기다림
- **WHEN** `/lessons/blink`를 기본값(200, 800)으로 실행한다
- **THEN** D13이 HIGH로 0.2초, LOW로 0.8초 있기를 되풀이한다

#### Scenario: 실행 중 값 바꾸기
- **WHEN** 실행 중에 켜져 있는 시간을 바꾼다
- **THEN** 다음 번 켜질 때부터 새 값으로 기다린다

#### Scenario: 멈춤
- **WHEN** "멈춤"을 누른다
- **THEN** 실행 줄 강조와 핀 표시가 사라지고 LED가 꺼진다

### Requirement: 스케치 없는 수업
스케치가 없는 수업은 스케치 영역과 "실행", "복사"를 보여 주지 않아야 한다(MUST). 값은 부품의 조작 카드에 있고, 바꾸면 3D 회로가 바로 따라 바뀐다. 조작 카드에 "실행해서 보기"가 없다.

#### Scenario: 스케치 영역 없음
- **WHEN** `/lessons/circuit`을 연다
- **THEN** 스케치, "실행", "복사", 시리얼 모니터, "스케치 값"이 보이지 않는다

#### Scenario: 조작 카드의 값
- **WHEN** 3D 화면의 보드를 누른다
- **THEN** 조작 카드에 "USB 전원"과 "풀어 볼 연결"이 있고 "실행해서 보기"는 없다

### Requirement: 스케치 문법 강조
스케치는 아두이노 코드에 맞게 색을 입혀 보여 줘야 한다(MUST). `LED_BUILTIN`은 상수로, `30000UL`처럼 접미사가 붙은 수는 수 하나로 보인다.

#### Scenario: 내장 LED 상수
- **WHEN** `LED_BUILTIN`이 든 스케치를 본다
- **THEN** `LED_BUILTIN`이 `HIGH`, `OUTPUT`과 같은 상수 색으로 보인다

### Requirement: PWM 핀 표시
스케치가 `analogWrite`로 값을 쓴 핀은, 핀 표시에 0~255의 값과 켜져 있는 시간의 비율(%)이 함께 나와야 한다(MUST). 그 핀의 막대는 한 줄로 채우는 대신 켜진 구간과 꺼진 구간이 번갈아 나오는 모습으로 비율을 보여 준다.

#### Scenario: 값과 비율
- **WHEN** 스케치가 11번 핀에 100을 쓴다
- **THEN** 핀 표시에 "D11 PWM 100 · 39%"가 나온다

#### Scenario: 끝 값
- **WHEN** 스케치가 0 또는 255를 쓴다
- **THEN** 핀 표시가 "PWM 0 · 0%" 또는 "PWM 255 · 100%"이고, 막대가 모두 꺼지거나 모두 켜진 모습이다

#### Scenario: 디지털 핀
- **WHEN** 스케치가 `digitalWrite`로 핀을 켠다
- **THEN** 핀 표시는 전과 같이 "HIGH"와 한 줄로 찬 막대다

### Requirement: 긴 줄 줄바꿈
스케치 창은 창보다 긴 줄을 옆으로 넘기지 않고 창 너비에서 줄을 바꿔 보여 줘야 한다(MUST). 이어지는 줄은 들여 써서 새 줄과 구별되고, 줄 번호는 줄마다 하나다. 한글은 낱말 사이에서만 줄을 바꾼다. "복사"한 스케치에는 보이는 줄바꿈이 들어가지 않는다.

#### Scenario: 긴 for 줄
- **WHEN** 1440px 너비에서 `/lessons/pwm-fade-up`을 연다
- **THEN** `for (int brightness = 0; brightness <= 255; brightness += 5) {`가 끝까지 보이고, 스케치 창에 가로 스크롤이 없다

#### Scenario: 줄 번호
- **WHEN** 긴 줄이 두 줄로 보인다
- **THEN** 그 줄의 번호는 하나이고, 다음 줄의 번호가 이어진다

#### Scenario: 실행 줄
- **WHEN** 줄을 바꿔 보여 주는 줄이 실행 중인 줄이 된다
- **THEN** 그 줄 전체(두 줄 모두)가 강조된다

#### Scenario: 복사
- **WHEN** 긴 줄이 있는 스케치를 "복사"한다
- **THEN** 클립보드의 스케치는 원본과 같고, 긴 줄은 한 줄이다

### Requirement: 시리얼 출력
스케치가 `Serial.print()`와 `Serial.println()`으로 보낸 글은 시리얼 모니터에 보낸 그대로 나와야 한다(MUST). `print`로 보낸 글은 같은 줄에 이어지고 `println`에서 줄이 바뀐다. 스케치가 시리얼로 글을 보낼 때 보드의 TX LED가 깜빡인다. 업로드 안내처럼 앱이 알리는 글은 스케치가 보낸 글과 다른 모습(흐린 글씨)으로 보인다.

#### Scenario: print와 println
- **WHEN** 스케치가 `Serial.print("light:")` 다음에 `Serial.println(lightValue)`를 실행하고 값이 690이다
- **THEN** 시리얼 모니터에 `light:690` 한 줄이 나온다

#### Scenario: 스케치가 보낸 글만
- **WHEN** `/lessons/light-sensor-read`에서 스케치를 실행한다
- **THEN** 업로드 안내 뒤로는 `light:` 줄만 나오고, 핀이 바뀐 기록은 나오지 않는다

#### Scenario: TX LED
- **WHEN** 스케치가 시리얼로 한 줄을 보낸다
- **THEN** 보드의 TX LED가 잠깐 켜진다

### Requirement: 시리얼 모니터의 통신 속도
스케치에 `Serial.begin(속도)`가 있으면 시리얼 모니터의 머리에 그 속도가 `115200 baud`처럼 보여야 한다(MUST). 실제 IDE에서 모니터의 속도를 이 값에 맞춰야 한다는 것을 알려 준다.

#### Scenario: 115200
- **WHEN** `/lessons/light-sensor-read`를 연다
- **THEN** 시리얼 모니터의 머리에 "115200 baud"가 보인다

#### Scenario: 9600
- **WHEN** `/lessons/knob`을 연다
- **THEN** 시리얼 모니터의 머리에 "9600 baud"가 보인다

### Requirement: Serial이 없는 스케치의 실행 기록
스케치에 `Serial.begin()`이 없으면 모니터의 이름은 "시리얼 모니터"가 아니라 "실행 기록"이어야 하고 통신 속도는 보이지 않아야 한다(MUST). 이 창에는 전과 같이 핀이 바뀐 기록이 나온다. 이런 스케치는 실행해도 TX LED가 깜빡이지 않는다.

#### Scenario: 신호등 수업
- **WHEN** `/lessons/traffic-red-blink`에서 스케치를 실행한다
- **THEN** 창의 이름이 "실행 기록"이고 `redPin(11) → HIGH` 같은 줄이 나온다
- **AND** 보드의 TX LED는 켜지지 않는다

### Requirement: 스케치 값
부품을 조작하지 않고 스케치를 바꾸는 값(시간, 기준값, 부등호 등)은 수업 패널의 스케치 바로 위 "스케치 값"에 모아 보여 줘야 한다(MUST). 부품을 조작하는 값은 여기에 나오지 않고 그 부품의 조작 카드에 나온다. "스케치 값"의 "기본값"은 여기에 있는 값만 되돌린다.

#### Scenario: 값이 나뉜다
- **WHEN** `/lessons/smart-streetlight`를 연다
- **THEN** "스케치 값"에 기준값, 부등호, 읽는 간격이 있고, 주변 밝기와 가림판은 조도센서의 조작 카드에 있다

#### Scenario: 스케치 값만 있는 수업
- **WHEN** `/lessons/traffic-sequence`를 연다
- **THEN** 세 불빛의 시간이 "스케치 값"에 있고, 값을 바꾸면 바로 아래 코드의 수가 바뀐다

#### Scenario: 코드의 값을 누른다
- **WHEN** 코드에서 강조된 값을 누른다
- **THEN** "스케치 값"의 그 값으로 초점이 옮겨 간다

#### Scenario: 기본값
- **WHEN** 가림판을 반쯤 가려 둔 채 "스케치 값"의 "기본값"을 누른다
- **THEN** 스케치 값은 기본값이 되고 가림판은 그대로다

### Requirement: 3D 화면을 쓸 수 없을 때의 값
3D 화면을 띄우지 못한 기기에서는 부품을 조작하는 값도 수업 패널에서 바꿀 수 있어야 한다(MUST). 스케치는 전과 같이 실행된다.

#### Scenario: WebGL 없음
- **WHEN** WebGL을 쓸 수 없는 브라우저에서 `/lessons/light-sensor-read`를 연다
- **THEN** 3D 화면 자리에 안내가 보이고, 수업 패널의 "스케치 값"에 주변 밝기와 가림판이 함께 나온다

#### Scenario: 스케치가 없는 수업
- **WHEN** 같은 브라우저에서 `/lessons/circuit`을 연다
- **THEN** 수업 패널의 "실험 값"에 USB 전원과 풀어 볼 연결이 나온다

### Requirement: 기다리지 않는 loop()의 실행 줄
`delay()` 없이 도는 `loop()`는 한 바퀴를 1ms로 쳐서 실행해야 한다(MUST). 실행 줄은 평소에는 `loop()`의 마지막 줄을 강조하고, 평소와 다른 길로 간 바퀴(조건문의 안쪽을 실행한 바퀴)는 평소에 지나지 않던 줄을 차례로 잠깐씩 보여 준다. 줄을 보여 주는 동안에도 코드는 멈추지 않고 실행된다.

#### Scenario: 평소
- **WHEN** `button-toggle-debounce`를 실행하고 버튼을 누르지 않는다
- **THEN** 실행 줄이 `loop()`의 마지막 줄 `lastReading = currentReading;`에 머문다

#### Scenario: 버튼을 누른 순간
- **WHEN** 버튼을 누른다
- **THEN** 실행 줄이 `ledState = !ledState;`와 `digitalWrite(ledPin, HIGH);`, `Serial.println("LED:ON");`을 차례로 지난 뒤 마지막 줄로 돌아간다

#### Scenario: 처음 한 바퀴
- **WHEN** 스케치를 실행한다
- **THEN** 실행 줄이 `setup()`의 줄과 `loop()` 첫 바퀴의 줄을 차례로 지난다

#### Scenario: 코드는 멈추지 않는다
- **WHEN** 실행 줄이 사건의 줄을 보여 주는 동안 버튼을 뗐다 다시 누른다
- **THEN** 그 누름도 놓치지 않고 빨간불이 바뀐다

### Requirement: 소리 출력과 음소거
소리를 내는 장치(능동부저)는 스케치가 켠 동안만 브라우저에서 소리를 내야 한다(MUST). 스케치를 멈추거나 다른 수업으로 옮기면 소리가 바로 그친다. 소리 나는 장치가 있는 수업에서는 3D 화면의 도구 막대에 소리 단추가 있고, 끄면 소리가 나지 않으며 그 선택은 새로 고쳐도 남는다. 소리를 꺼도 3D의 부저 위에 소리 물결이 보인다.

#### Scenario: 울리고 쉬기
- **WHEN** `/lessons/active-buzzer`를 기본값으로 실행한다
- **THEN** 0.3초 동안 소리가 나고 0.7초 동안 그치기를 되풀이하고, 소리가 나는 동안 부저 위에 물결이 보인다

#### Scenario: 멈춤
- **WHEN** 소리가 나는 동안 "멈춤"을 누른다
- **THEN** 소리가 바로 그친다

#### Scenario: 음소거
- **WHEN** 도구 막대의 소리 단추를 눌러 끄고 페이지를 새로 고친다
- **THEN** 소리 단추가 꺼진 채이고, 실행해도 소리는 나지 않지만 물결은 보인다

#### Scenario: 소리 없는 수업
- **WHEN** `/lessons/smart-streetlight`를 연다
- **THEN** 도구 막대에 소리 단추가 없다
