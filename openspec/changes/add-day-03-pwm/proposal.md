# Proposal

## Why

2일차까지는 불빛을 켜거나 끄기만 했습니다. 3일차 "PWM과 숨쉬는 LED"는 밝기를 숫자로 정하고(`analogWrite`), 그 숫자를 변수와 `for`문으로 바꾸는 첫 수업입니다. 지금 회로 계층의 불빛은 켜짐과 꺼짐만 알아서, 밝기를 다루는 조작을 여기서 더합니다.

## What Changes

- **3일차 수업 3개**를 원본(`docs/10days-arduino/day-03.mdx`)의 단계대로 옮깁니다. 회로는 세 수업 모두 2일차의 빨간불과 같습니다(신호등 R → D11, GND → GND).
  - `pwm-brightness` 숫자로 밝기 조절하기: `pwm_brightness.ino`. 밝기 값(0~255)을 바꿔 가며 10, 100, 255의 밝기를 비교합니다.
  - `pwm-fade-up` 조금씩 밝아지는 빛 만들기: `pwm_fade_up.ino`. `for`문이 밝기를 0부터 255까지 5씩 올립니다. 한 단계마다 기다리는 시간과 다 밝아진 뒤 쉬는 시간을 바꿔 봅니다.
  - `pwm-breathe` 숨쉬는 LED 완성하기: `pwm_breathe.ino`. 밝아지는 반복문과 어두워지는 반복문을 잇습니다. 두 반복문의 기다리는 시간을 따로 바꿔 호흡의 리듬을 만듭니다.
- 수업 목록에 **3일차 묶음**이 2일차와 "더 해 보기" 사이에 생깁니다. 진도의 전체 수가 6에서 9가 됩니다.
- **불빛의 밝기 조절**: 회로의 불빛이 `analogWrite`에 해당하는 조작을 갖습니다. 3D의 LED는 값이 클수록 밝아지고, 작은 값(10)에서도 켜진 것이 보입니다.
- **PWM 핀 표시**: 핀 표시가 PWM 핀의 값과 켜져 있는 시간의 비율을 함께 보여 줍니다(`PWM 100 · 39%`). 막대는 켜진 구간과 꺼진 구간이 번갈아 나오는 모습이 됩니다. 원본 확인 항목의 "PWM을 켜진 시간의 비율로 설명"을 화면에서 볼 수 있게 하려는 것입니다. "더 해 보기"의 `knob`도 PWM 핀(D9)을 써서 같은 표시가 됩니다.
- 1일차와 2일차 수업의 회로, 스케치, 3D 모습은 바뀌지 않습니다.

### 확정할 것

구현은 기본안을 따릅니다. 다르게 하고 싶은 것은 검토 때 정합니다.

| 확정할 것 | 기본안 | 다른 선택 |
|---|---|---|
| `pwm-brightness`에서 실행 중에 밝기 값을 바꿀 때 | 바꾸는 즉시 밝기가 바뀝니다. 실제 보드에서는 다시 업로드해야 한다는 것은 도움말에 적습니다. | 멈췄다 다시 실행해야 반영 |
| 3D LED의 밝기 | 눈이 느끼는 밝기에 맞춰 작은 값도 보이게 합니다(값 10에서도 켜진 것이 보임). | 값에 정비례 (10은 거의 꺼진 것처럼 보임) |
| PWM 핀 표시 | 값과 비율(`PWM 100 · 39%`), 켜짐과 꺼짐 구간이 번갈아 나오는 막대. `knob`의 D9도 같이 바뀝니다. | 지금처럼 값만(`PWM 100`) |
| `Serial`이 없는 스케치의 시리얼 모니터 | 2일차와 같이 핀에 쓴 값이 바뀔 때마다 한 줄(`redPin(11) → 125`). 반복문에서는 값이 빠르게 흘러갑니다. | 반복문 안의 기록은 남기지 않기 |
| `for`문이 더하는 값(5) | 실험 값으로 넣지 않습니다(원본 확인 항목이 "5씩 커지는 것"). | 1, 5, 15, 51 가운데 고르기 |

## Capabilities

### New Capabilities

- `lessons-day-03`: 3일차 "PWM과 숨쉬는 LED"의 수업 3개가 담는 내용과 동작, 밝기가 3D에 보이는 방식

### Modified Capabilities

- `sketch-simulation`: PWM 핀의 핀 표시(값과 켜져 있는 시간의 비율)가 더해집니다.
- `lesson-catalog`: 3일차 묶음이 생겨 묶음 목록, 묶음 사이 이동, 진도의 예가 바뀝니다. 규칙은 그대로입니다.

## Impact

- 수업 데이터: `src/lessons/day3/`(수업 3개와 묶음), `src/lessons/index.ts`. 비교용 스케치 3개(`pwm_brightness.ino`, `pwm_fade_up.ino`, `pwm_breathe.ino`)가 `src/lessons/__fixtures__/sketches/`에 생깁니다.
- 회로: `src/circuit/devices/lamp.ts`(`Led.pwm`, 눈이 느끼는 밝기), `traffic.ts`(잇지 않은 불빛의 `pwm`), `src/circuit/pins.ts`(PWM 핀).
- 화면: `src/components/PinReadout.tsx`와 `src/app/globals.css`(PWM 표시), 글을 만드는 함수는 `src/lib/pin-state.ts`로 옮깁니다. Next의 경로나 설정은 건드리지 않습니다.
- 저장소(localStorage)는 바뀌지 않습니다.
- 테스트: `src/lessons/day3/day3.test.ts`, `src/lib/pin-state.test.ts`가 생기고, 목록과 장치 테스트가 늘어납니다.
- 문서: `README.md`의 수업 목록, `docs/TASKS.md`.
