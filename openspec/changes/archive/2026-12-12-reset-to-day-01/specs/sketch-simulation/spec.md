## MODIFIED Requirements

### Requirement: 실행 줄과 핀 표시
스케치를 실행하면 코드가 적힌 순서와 시간대로 동작해야 한다(MUST). 지금 실행 중인 줄이 강조되고, 핀의 상태가 핀 표시에 나오며, 3D 부품이 그 상태를 따른다. 강조되는 줄은 항상 스케치에 있는 줄이다. 핀 표시는 핀마다 이름과 "HIGH" 또는 "LOW", 그리고 그에 맞춰 끝까지 차거나 빈 막대를 보여 준다.

#### Scenario: delay만큼 기다림
- **WHEN** `/lessons/blink`를 기본값(200, 800)으로 실행한다
- **THEN** D13이 HIGH로 0.2초, LOW로 0.8초 있기를 되풀이한다

#### Scenario: 실행 중 값 바꾸기
- **WHEN** 실행 중에 켜져 있는 시간을 바꾼다
- **THEN** 다음 번 켜질 때부터 새 값으로 기다린다

#### Scenario: 멈춤
- **WHEN** "멈춤"을 누른다
- **THEN** 실행 줄 강조와 핀 표시가 사라지고 LED가 꺼진다

#### Scenario: 핀 표시의 모습
- **WHEN** 스케치가 `digitalWrite`로 13번 핀을 켰다가 끈다
- **THEN** 핀 표시가 "D13", "HIGH"와 끝까지 찬 막대였다가 "LOW"와 빈 막대로 바뀐다

### Requirement: 스케치 없는 수업
스케치가 없는 수업은 스케치 영역과 "실행", "복사"를 보여 주지 않아야 한다(MUST). 값은 부품의 조작 카드에 있고, 바꾸면 3D 회로가 바로 따라 바뀐다. 조작 카드에 "실행해서 보기"가 없다.

#### Scenario: 스케치 영역 없음
- **WHEN** `/lessons/circuit`을 연다
- **THEN** 스케치, "실행", "복사", 실행 기록, "스케치 값"이 보이지 않는다

#### Scenario: 조작 카드의 값
- **WHEN** 3D 화면의 보드를 누른다
- **THEN** 조작 카드에 "USB 전원"과 "풀어 볼 연결"이 있고 "실행해서 보기"는 없다

### Requirement: 스케치 문법 강조
스케치는 아두이노 코드에 맞게 색을 입혀 보여 줘야 한다(MUST). `LED_BUILTIN`은 상수로 보인다.

#### Scenario: 내장 LED 상수
- **WHEN** `LED_BUILTIN`이 든 스케치를 본다
- **THEN** `LED_BUILTIN`이 `HIGH`, `OUTPUT`과 같은 상수 색으로 보인다

### Requirement: 3D 화면을 쓸 수 없을 때의 값
3D 화면을 띄우지 못한 기기에서는 부품을 조작하는 값도 수업 패널에서 바꿀 수 있어야 한다(MUST).

#### Scenario: WebGL 없음
- **WHEN** WebGL을 쓸 수 없는 브라우저에서 `/lessons/blink`를 브레드보드 보기로 연다
- **THEN** 3D 화면 자리에 안내가 보이고, 수업 패널의 "스케치 값"에 켜져 있는 시간, 꺼져 있는 시간과 함께 LED 색이 나온다

#### Scenario: 스케치가 없는 수업
- **WHEN** 같은 브라우저에서 `/lessons/circuit`을 연다
- **THEN** 수업 패널의 "실험 값"에 USB 전원과 풀어 볼 연결이 나온다

## ADDED Requirements

### Requirement: 긴 줄 줄바꿈
스케치 창은 창보다 긴 줄을 옆으로 넘기지 않고 창 너비에서 줄을 바꿔 보여 줘야 한다(MUST). 이어지는 줄은 들여 써서 새 줄과 구별되고, 줄 번호는 줄마다 하나다. 한글은 낱말 사이에서만 줄을 바꾼다. "복사"한 스케치에는 보이는 줄바꿈이 들어가지 않는다.

#### Scenario: 주석이 긴 줄
- **WHEN** 1440px 너비에서 `/lessons/blink`를 연다
- **THEN** `delay(200);   // 0.2초 켜진 상태로 기다리기`가 두 줄에 걸쳐 끝까지 보이고, 스케치 창에 가로 스크롤이 없다

#### Scenario: 줄 번호
- **WHEN** 긴 줄이 두 줄로 보인다
- **THEN** 그 줄의 번호는 하나이고, 다음 줄의 번호가 이어진다

#### Scenario: 실행 줄
- **WHEN** 줄을 바꿔 보여 주는 줄이 실행 중인 줄이 된다
- **THEN** 그 줄 전체(두 줄 모두)가 강조된다

#### Scenario: 복사
- **WHEN** 긴 줄이 있는 스케치를 "복사"한다
- **THEN** 클립보드의 스케치는 원본과 같고, 긴 줄은 한 줄이다

### Requirement: Serial이 없는 스케치의 실행 기록
지금 수업의 스케치는 `Serial`을 쓰지 않는다. 스케치 아래 창의 이름은 늘 "실행 기록"이어야 하고 통신 속도는 보이지 않아야 한다(MUST). 이 창에는 업로드 안내와 핀이 바뀐 기록이 나온다. 스케치를 실행해도 보드의 TX LED는 깜빡이지 않는다.

#### Scenario: 깜빡이는 수업
- **WHEN** `/lessons/blink`에서 스케치를 실행한다
- **THEN** 창의 이름이 "실행 기록"이고, 업로드 안내 뒤에 `LED_BUILTIN(13) → HIGH` 같은 줄이 나온다
- **AND** 보드의 TX LED는 켜지지 않는다

### Requirement: 스케치 값
스케치를 바꾸는 값(켜져 있는 시간, 깜빡임 간격 등)은 수업 패널의 스케치 바로 위 "스케치 값"에 모아 보여 줘야 한다(MUST). 그 가운데 부품과 짝인 값은 그 부품의 조작 카드에도 같은 조절기로 보이고, 어느 쪽에서 바꿔도 두 곳의 조절기와 코드가 함께 바뀐다. 스케치에 들어가지 않고 부품만 조작하는 값(LED 색)은 여기에 나오지 않고 그 부품의 조작 카드에만 나온다. "스케치 값"의 "기본값"은 수업 패널의 값(여기에 있는 값과 지금 보기에 없어서 보이지 않는 값)을 되돌리고, 부품의 조작 카드에만 있는 값은 건드리지 않는다.

#### Scenario: 값이 나뉜다
- **WHEN** `/lessons/blink`를 브레드보드 보기로 연다
- **THEN** "스케치 값"에 켜져 있는 시간과 꺼져 있는 시간이 있고, LED 색은 "LED와 저항"의 조작 카드에만 있다

#### Scenario: 값을 바꾸면 코드가 바뀐다
- **WHEN** `/lessons/meet`에서 "스케치 값"의 깜빡임 간격을 500으로 바꾼다
- **THEN** 바로 아래 코드의 `delay(1000);` 두 줄이 `delay(500);`이 된다

#### Scenario: 코드의 값을 누른다
- **WHEN** 코드에서 강조된 값을 누른다
- **THEN** "스케치 값"의 그 값으로 초점이 옮겨 간다

#### Scenario: 기본값
- **WHEN** `/lessons/blink`의 브레드보드 보기에서 LED 색을 파랑으로 바꿔 둔 채 "스케치 값"의 "기본값"을 누른다
- **THEN** 두 시간은 200과 800이 되고 LED 색은 파랑 그대로다

#### Scenario: 부품의 카드에도 보인다
- **WHEN** `/lessons/meet`에서 3D 화면의 L LED를 누른다
- **THEN** 조작 카드에 깜빡임 간격이 있고, "스케치 값"에도 같은 값이 그대로 있다

#### Scenario: 카드에서 바꾼다
- **WHEN** L LED의 조작 카드에서 깜빡임 간격을 500으로 바꾼다
- **THEN** "스케치 값"의 깜빡임 간격도 500이 되고 코드의 `delay(500);` 두 줄이 강조된다

#### Scenario: 패널에서 바꾼다
- **WHEN** L LED의 조작 카드를 연 채 "스케치 값"의 깜빡임 간격을 바꾼다
- **THEN** 조작 카드의 깜빡임 간격이 같은 값으로 바뀐다

### Requirement: 값과 부품의 짝
스케치 값이 어느 부품의 조작 카드에도 보일지는 그 값이 하는 일로 정해야 한다(MUST). 부품이 하는 일을 정하는 값(켜져 있는 시간, 깜빡이는 간격)은 그 부품에 둔다. 짝인 부품이 화면에 없는 값은 "스케치 값"에만 둔다.

#### Scenario: 하는 일을 정하는 값
- **WHEN** `/lessons/meet`에서 L LED의 조작 카드를 연다
- **THEN** 깜빡임 간격이 있다

#### Scenario: 보기에 따라 달라지는 짝
- **WHEN** `/lessons/blink`를 모듈 보기로 열어 L LED의 조작 카드를 연다
- **THEN** 켜져 있는 시간과 꺼져 있는 시간이 있다
- **AND** 브레드보드 보기에서는 두 시간이 "LED와 저항"의 카드에 LED 색과 함께 있다

#### Scenario: 3D 화면을 쓸 수 없을 때
- **WHEN** WebGL을 쓸 수 없는 브라우저에서 `/lessons/blink`를 연다
- **THEN** 두 시간이 "스케치 값"에 한 번씩만 나온다

## RENAMED Requirements

- FROM: `### Requirement: 긴 줄 줄바꿈`
- TO: `### Requirement: 긴 줄 줄바꿈 (바꾸기 전)`

- FROM: `### Requirement: Serial이 없는 스케치의 실행 기록`
- TO: `### Requirement: Serial이 없는 스케치의 실행 기록 (바꾸기 전)`

- FROM: `### Requirement: 스케치 값`
- TO: `### Requirement: 스케치 값 (바꾸기 전)`

- FROM: `### Requirement: 값과 부품의 짝`
- TO: `### Requirement: 값과 부품의 짝 (바꾸기 전)`

## REMOVED Requirements

### Requirement: 긴 줄 줄바꿈 (바꾸기 전)
**Reason**: OpenSpec은 MODIFIED로 시나리오를 빼거나 시나리오 이름을 바꾸지 못하게 막아서, 옛 블록을 이 이름으로 옮겨 지우고 원래 이름의 요구사항을 ADDED로 다시 넣습니다. 시나리오 "긴 for 줄"을 남은 수업의 긴 줄로 바꿔 "주석이 긴 줄"로 고쳐 적었습니다.
**Migration**: 원래 이름("긴 줄 줄바꿈")으로 ADDED에 다시 넣은 요구사항이 대신합니다. 3일차(`pwm-fade-up`)를 되살릴 때 "긴 for 줄"을 태그 `all-lessons-2026-12-11`의 `openspec/specs/sketch-simulation/spec.md`에서 다시 가져옵니다.

### Requirement: Serial이 없는 스케치의 실행 기록 (바꾸기 전)
**Reason**: OpenSpec은 MODIFIED로 시나리오를 빼거나 시나리오 이름을 바꾸지 못하게 막아서, 옛 블록을 이 이름으로 옮겨 지우고 원래 이름의 요구사항을 ADDED로 다시 넣습니다. 창의 이름이 늘 "실행 기록"이라고 고치고, 시나리오 "신호등 수업"을 `/lessons/blink`의 "깜빡이는 수업"으로 바꿨습니다.
**Migration**: 원래 이름("Serial이 없는 스케치의 실행 기록")으로 ADDED에 다시 넣은 요구사항이 대신합니다. 2일차를 되살릴 때 "신호등 수업"을, 4일차를 되살릴 때 `Serial.begin()`에 따라 이름이 갈리는 문장을 태그 `all-lessons-2026-12-11`의 `openspec/specs/sketch-simulation/spec.md`에서 다시 가져옵니다.

### Requirement: 스케치 값 (바꾸기 전)
**Reason**: OpenSpec은 MODIFIED로 시나리오를 빼거나 시나리오 이름을 바꾸지 못하게 막아서, 옛 블록을 이 이름으로 옮겨 지우고 원래 이름의 요구사항을 ADDED로 다시 넣습니다. 시나리오 "스케치 값만 있는 수업"을 "값을 바꾸면 코드가 바뀐다"로 고쳐 적고, 나머지의 예를 `/lessons/meet`과 `/lessons/blink`로 바꿨습니다. 측정 기록의 기준값과 맞물린 값의 문장도 뺐습니다.
**Migration**: 원래 이름("스케치 값")으로 ADDED에 다시 넣은 요구사항이 대신합니다. 2일차를 되살릴 때 "스케치 값만 있는 수업"을, 4일차와 맞물린 값을 쓰는 일차를 되살릴 때 뺀 문장을 태그 `all-lessons-2026-12-11`의 `openspec/specs/sketch-simulation/spec.md`에서 다시 가져옵니다.

### Requirement: 값과 부품의 짝 (바꾸기 전)
**Reason**: OpenSpec은 MODIFIED로 시나리오를 빼거나 시나리오 이름을 바꾸지 못하게 막아서, 옛 블록을 이 이름으로 옮겨 지우고 원래 이름의 요구사항을 ADDED로 다시 넣습니다. 신호를 정하는 상수, 읽는 간격, 기준값과 부등호, 코드의 짜임을 고르는 값의 규칙과 시나리오 "읽는 간격은 재는 부품에", "기준값은 반응하는 부품에", "코드의 상수", "짜임을 고르는 값", "보드만 있는 수업"을 뺐습니다(그런 값을 쓰는 수업이 남아 있지 않음).
**Migration**: 원래 이름("값과 부품의 짝")으로 ADDED에 다시 넣은 요구사항이 대신합니다. 그 값을 쓰는 일차(짜임을 고르는 값 2일차, 읽는 간격과 기준값 4·5일차, 코드의 상수와 보드만 있는 수업 6일차)를 되살릴 때 그 규칙과 시나리오를 태그 `all-lessons-2026-12-11`의 `openspec/specs/sketch-simulation/spec.md`에서 다시 가져옵니다.

### Requirement: PWM 핀 표시
**Reason**: `analogWrite`를 쓰는 수업은 3일차부터입니다. 남은 수업의 핀은 HIGH와 LOW뿐이라 핀 표시의 PWM 값·비율·끊긴 막대를 뺐습니다. 디지털 핀의 모습("HIGH"와 찬 막대)은 "실행 줄과 핀 표시"로 옮겼습니다.
**Migration**: 3일차를 되살릴 때 태그 `all-lessons-2026-12-11`의 `openspec/specs/sketch-simulation/spec.md`에서 이 요구사항을 다시 가져옵니다.

### Requirement: 시리얼 출력
**Reason**: `Serial.print()`를 쓰는 수업은 4일차부터입니다. 남은 수업의 스케치는 시리얼로 글을 보내지 않아서 스케치가 보낸 글의 표시와 TX LED 깜빡임을 뺐습니다.
**Migration**: 4일차를 되살릴 때 태그 `all-lessons-2026-12-11`의 `openspec/specs/sketch-simulation/spec.md`에서 이 요구사항을 다시 가져옵니다. 그때까지 창에는 "Serial이 없는 스케치의 실행 기록"대로 업로드 안내와 핀이 바뀐 기록이 나옵니다.

### Requirement: 시리얼 모니터의 통신 속도
**Reason**: `Serial.begin()`이 든 스케치가 4일차부터라, 창의 머리에 통신 속도를 보여 줄 수업이 없습니다. 창의 이름은 늘 "실행 기록"입니다.
**Migration**: 4일차를 되살릴 때 태그 `all-lessons-2026-12-11`의 `openspec/specs/sketch-simulation/spec.md`에서 이 요구사항을 다시 가져옵니다.

### Requirement: 기다리지 않는 loop()의 실행 줄
**Reason**: `delay()` 없이 도는 `loop()`는 6일차(버튼)부터 나옵니다. 남은 수업의 `loop()`는 모두 `delay()`로 기다려서, 평소와 다른 길로 간 바퀴의 줄을 차례로 보여 주는 표시를 뺐습니다.
**Migration**: 6일차를 되살릴 때 태그 `all-lessons-2026-12-11`의 `openspec/specs/sketch-simulation/spec.md`에서 이 요구사항을 다시 가져옵니다. "보드 알아보기"에 스케치를 넣는 변경(R5)이 기다리지 않는 `loop()`를 쓰면 그 변경이 필요한 만큼을 먼저 되살립니다.

### Requirement: 소리 출력과 음소거
**Reason**: 소리를 내는 장치(능동부저)는 7일차에 처음 나옵니다. 남은 수업에는 소리 나는 장치가 없어서 소리 출력과 도구 막대의 소리 단추를 뺐습니다.
**Migration**: 7일차를 되살릴 때 태그 `all-lessons-2026-12-11`의 `openspec/specs/sketch-simulation/spec.md`에서 이 요구사항을 다시 가져옵니다.
