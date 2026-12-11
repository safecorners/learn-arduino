import { trafficLight } from '../../circuit/devices/traffic';
import { createProgram } from '../../sim/program';
import { circuitLesson } from '../types';
import { LIGHTS, write } from './lights';

/**
 * 2일차 둘째 단계: 세 불빛을 빨강 → 초록 → 노랑 순서로 한 번에 하나씩 켜요 (원본 traffic_sequence.ino).
 * 원본 글의 질문("초록불을 끄는 줄이 없다면?")은 그 줄을 빼고 실행해 볼 수 있게 했어요.
 */
export const trafficSequence = circuitLesson({
  id: 'traffic-sequence',
  title: '세 가지 불빛에 순서 주기',
  tag: '순차 실행',
  summary:
    '빨강 → 초록 → 노랑 순서로 불빛이 바뀌어요. 명령은 위에서 아래로 차례대로 실행돼요. 다음 불빛을 켜기 전에 지금 불빛을 끄면 한 번에 하나씩 켜지는 신호등이 돼요.',
  tips: [
    '불빛 하나는 "켜기 → 기다리기 → 끄기" 세 줄이에요. 이 세 줄이 불빛마다 한 번씩 나와요.',
    '노란불을 끈 다음에는 `loop()`의 처음으로 돌아가 빨간불을 다시 켜요.',
    '"초록불 끄는 줄"을 "빼기"로 바꾸기 전에, 어떤 불빛들이 함께 켜질지 먼저 예상해 보세요.',
    '핀 이름 `redPin`, `yellowPin`, `greenPin`이 배선 카드의 11번, 12번, 13번 핀과 맞는지 확인해요.',
    '13번 핀은 보드의 L LED와도 이어져 있어요. 그래서 초록불이 켜지면 L LED도 함께 켜져요.',
    '시간을 바꾸면 스케치 첫 줄의 주석도 초 단위로 따라 바뀌어요.',
    '브레드보드 보기에서는 저항 세 개의 한쪽 다리를 모두 GND 레일(−)에 꽂아요. 그래서 GND 선은 하나면 돼요.',
  ],
  checks: [
    { id: 'sequence-1', label: 'R·Y·G 연결과 코드의 핀 번호가 맞는지 확인했어요.' },
    { id: 'sequence-2', label: '한 불빛을 끈 뒤 다음 불빛이 켜지는 순서를 설명했어요.' },
  ],
  source: { day: 2, step: 'sequence', file: 'traffic_sequence.ino' },
  params: [
    { key: 'redMs', label: '빨간불 시간', pair: 'lamp', type: 'range', min: 500, max: 5000, step: 500, value: 3000, unit: 'ms' },
    { key: 'greenMs', label: '초록불 시간', pair: 'lamp', type: 'range', min: 500, max: 5000, step: 500, value: 3000, unit: 'ms' },
    { key: 'yellowMs', label: '노란불 시간', pair: 'lamp', type: 'range', min: 500, max: 5000, step: 500, value: 1000, unit: 'ms' },
    {
      key: 'greenOff',
      label: '초록불 끄는 줄',
      type: 'choice',
      value: 'keep',
      options: [
        {
          value: 'keep',
          label: '넣기',
          note: '초록불을 끈 뒤에 노란불을 켜요. 한 번에 하나씩만 켜져요.',
          code: '\n  digitalWrite(greenPin, LOW);',
        },
        {
          value: 'skip',
          label: '빼기',
          note: '초록불을 끄는 줄이 없어요. 한번 켜진 초록불은 스케치가 멈출 때까지 꺼지지 않아요.',
          code: '',
        },
      ],
    },
  ],
  // 첫 줄 주석에 적는 초 단위 시간은 값에서 만들어요.
  derive: (v) => ({
    redSec: Number(v.redMs) / 1000,
    greenSec: Number(v.greenMs) / 1000,
    yellowSec: Number(v.yellowMs) / 1000,
  }),
  code: `// 2일차: 빨강 {{redSec}}초 → 초록 {{greenSec}}초 → 노랑 {{yellowSec}}초
const int redPin = 11;
const int yellowPin = 12;
const int greenPin = 13;

void setup() {
  pinMode(redPin, OUTPUT);
  pinMode(yellowPin, OUTPUT);
  pinMode(greenPin, OUTPUT);
}

void loop() {
  digitalWrite(redPin, HIGH);
  delay({{redMs}});
  digitalWrite(redPin, LOW);

  digitalWrite(greenPin, HIGH);
  delay({{greenMs}});{{greenOff}}

  digitalWrite(yellowPin, HIGH);
  delay({{yellowMs}});
  digitalWrite(yellowPin, LOW);
}`,

  circuit: { lamp: trafficLight({ r: LIGHTS.r.net, y: LIGHTS.y.net, g: LIGHTS.g.net }) },

  program(ctx) {
    const { lamp } = ctx.devices;
    return createProgram(ctx, {
      *setup(a) {
        a.line('pinMode(redPin, OUTPUT)');
        a.line('pinMode(yellowPin, OUTPUT)');
        a.line('pinMode(greenPin, OUTPUT)');
      },
      *loop(a) {
        write(a, lamp, 'r', true);
        yield* a.delay(Number(a.values.redMs), 'delay(', 0);
        write(a, lamp, 'r', false);

        write(a, lamp, 'g', true);
        yield* a.delay(Number(a.values.greenMs), 'delay(', 1);
        // 끄는 줄을 뺀 스케치에는 이 줄이 없어서, 초록불이 켜진 채로 다음 줄로 넘어가요.
        if (a.values.greenOff !== 'skip') write(a, lamp, 'g', false);

        write(a, lamp, 'y', true);
        yield* a.delay(Number(a.values.yellowMs), 'delay(', 2);
        write(a, lamp, 'y', false);
      },
    });
  },
});
