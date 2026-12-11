import { trafficLight } from '../../circuit/devices/traffic';
import { createProgram } from '../../sim/program';
import { circuitLesson } from '../types';
import { LIGHTS, write } from './lights';

/**
 * 2일차 첫 단계: 전원 대신 11번 핀으로 빨간불을 켜고 꺼요 (원본 traffic_red_blink.ino).
 * 1일차의 회로에서 R에 이었던 5V 선을 D11로 옮긴 회로예요.
 */
export const trafficRedBlink = circuitLesson({
  id: 'traffic-red-blink',
  title: '빨간불부터 제어하기',
  tag: '디지털 출력',
  summary:
    '전원 대신 11번 핀으로 빨간불을 켜고 꺼요. 1일차에는 5V에 이어 늘 켜 두었지만, 이제는 코드가 켜는 때와 끄는 때를 정해요. 디지털 출력은 HIGH일 때 약 5V, LOW일 때 약 0V가 돼요.',
  tips: [
    '이 신호등은 `HIGH`에서 켜져요. 11번 핀이 `HIGH`(약 5V)가 되면 전류가 흐르고, `LOW`(약 0V)가 되면 멈춰요.',
    '`redPin`은 핀 번호 11에 붙인 이름이에요. 번호 대신 이름을 쓰면 무엇을 켜는 줄인지 읽기 쉬워요.',
    '`pinMode(redPin, OUTPUT)`으로 출력을 준비하고, `digitalWrite()`로 켜짐과 꺼짐을 정해요.',
    '배선은 1일차에서 R에 이었던 `5V` 선을 11번 핀으로 옮기면 돼요. 실제로 선을 옮길 때는 먼저 USB 전원을 빼요.',
    '켜져 있는 시간과 꺼져 있는 시간을 서로 다르게 바꿔 보세요. 핀 표시의 `HIGH`와 `LOW`도 함께 바뀌어요.',
    '브레드보드 보기에서는 같은 회로를 빨간 LED와 220Ω 저항으로 꾸며요. 저항의 한쪽 다리는 GND 레일(−)에 꽂아요.',
  ],
  checks: [
    { id: 'output-1', label: '신호등 모듈 R을 D11, GND를 GND에 연결했어요.' },
    { id: 'output-2', label: 'HIGH·LOW에 따라 빨간불이 켜지고 꺼지는 것을 확인했어요.' },
  ],
  source: { day: 2, step: 'output', file: 'traffic_red_blink.ino' },
  params: [
    { key: 'onMs', label: '켜져 있는 시간', pair: 'lamp', type: 'range', min: 100, max: 3000, step: 100, value: 1000, unit: 'ms' },
    { key: 'offMs', label: '꺼져 있는 시간', pair: 'lamp', type: 'range', min: 100, max: 3000, step: 100, value: 1000, unit: 'ms' },
  ],
  code: `// 2일차: 신호등 모듈의 빨간불 깜빡이기
const int redPin = 11;

void setup() {
  pinMode(redPin, OUTPUT);
}

void loop() {
  digitalWrite(redPin, HIGH);
  delay({{onMs}});
  digitalWrite(redPin, LOW);
  delay({{offMs}});
}`,

  circuit: { lamp: trafficLight({ r: LIGHTS.r.net }) },

  program(ctx) {
    const { lamp } = ctx.devices;
    return createProgram(ctx, {
      *setup(a) {
        a.line('pinMode(redPin, OUTPUT)');
      },
      *loop(a) {
        write(a, lamp, 'r', true);
        yield* a.delay(Number(a.values.onMs), 'delay(', 0);
        write(a, lamp, 'r', false);
        yield* a.delay(Number(a.values.offMs), 'delay(', 1);
      },
    });
  },
});
