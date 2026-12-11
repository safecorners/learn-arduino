import { trafficLight } from '../../circuit/devices/traffic';
import { createProgram } from '../../sim/program';
import { circuitLesson } from '../types';
import { createRedWriter, RED } from './red';

/**
 * 3일차 첫 단계: analogWrite()에 0~255의 값을 주어 빨간불의 밝기를 정해요 (원본 pwm_brightness.ino).
 * 회로는 2일차의 빨간불과 같아요. 11번 핀은 PWM이 되는 핀이에요.
 */
export const pwmBrightness = circuitLesson({
  id: 'pwm-brightness',
  title: '숫자로 밝기 조절하기',
  tag: 'PWM',
  summary:
    'analogWrite()에 0~255의 값을 주면 빨간불의 밝기가 바뀌어요. 밝기 값은 brightness라는 변수에 담아 둬요. 핀은 0V와 5V를 아주 빠르게 오가고, 값이 클수록 켜져 있는 시간의 비율이 커져요.',
  tips: [
    '`analogWrite(redPin, brightness)`는 0~255의 값으로 밝기를 정해요. 0은 계속 꺼짐, 255는 계속 켜짐이에요.',
    'PWM은 중간 전압을 계속 내보내는 것이 아니에요. 0V와 5V를 빠르게 되풀이하면서 켜져 있는 시간의 비율을 바꿔요. `127`이면 약 절반의 시간 동안 켜져요.',
    '밝기 값을 10, 100, 255로 바꿔 가며 비교해 보세요. 핀 표시에 값과 켜져 있는 시간의 비율(%)이 함께 나와요.',
    '핀 표시의 막대는 켜진 구간과 꺼진 구간의 비율을 보여 주는 그림이에요. 실제로는 1초에 약 490번 되풀이해서 눈에는 깜빡임이 보이지 않아요.',
    '`brightness`는 밝기 값을 담아 두는 변수예요. 실제 보드에서는 값을 바꾼 뒤 다시 업로드해야 하지만, 여기서는 바꾸는 즉시 밝기가 바뀌어요.',
    'Uno에서 PWM이 되는 핀은 보드에 `~` 표시가 있는 3, 5, 6, 9, 10, 11번이에요. 12번과 13번은 PWM 핀이 아니라서 이 실습에서는 선을 옮기지 않아요.',
    '배선은 2일차의 빨간불과 같아요. 신호등의 R을 11번 핀에, GND를 GND에 이어요.',
  ],
  checks: [
    { id: 'brightness-1', label: 'R을 PWM 핀 D11에 연결했어요.' },
    { id: 'brightness-2', label: '10·100·255의 밝기를 비교하고 PWM을 켜진 시간의 비율로 설명했어요.' },
  ],
  source: { day: 3, step: 'brightness', file: 'pwm_brightness.ino' },
  params: [{ key: 'brightness', label: '밝기 값 (brightness)', pair: 'lamp', type: 'range', min: 0, max: 255, step: 1, value: 100 }],
  code: `// 3일차: brightness를 10, 100, 255로 바꾸고 다시 업로드해 보세요.
const int redPin = 11;
int brightness = {{brightness}};

void setup() {
  pinMode(redPin, OUTPUT);
}

void loop() {
  analogWrite(redPin, brightness);
}`,

  circuit: { lamp: trafficLight({ r: RED.net }) },

  program(ctx) {
    const red = createRedWriter(ctx.devices.lamp);
    return createProgram(ctx, {
      setup(a) {
        red.reset();
        a.line('pinMode(redPin, OUTPUT)');
      },
      // delay가 없는 loop()예요. 같은 줄을 쉬지 않고 되풀이하고, 값은 바퀴마다 다시 읽어요.
      loop(a) {
        red.write(a, Number(a.values.brightness));
      },
    });
  },
});
