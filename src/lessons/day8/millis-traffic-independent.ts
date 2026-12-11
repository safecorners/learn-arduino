import type { Light } from '../../circuit/devices/traffic';
import { createProgram } from '../../sim/program';
import { circuitLesson, type RangeParam } from '../types';
import { PINS, trafficCircuit, writeLight } from './circuit';

const NAMES = { r: 'red', y: 'yellow', g: 'green' } as const satisfies Record<Light, string>;
const LABELS = { r: '빨강', y: '노랑', g: '초록' } as const satisfies Record<Light, string>;
const ORDER: readonly Light[] = ['r', 'y', 'g'];

/** 불빛마다의 간격: 스케치의 redInterval, yellowInterval, greenInterval */
const interval = (light: Light, value: number): RangeParam => ({
  key: `${NAMES[light]}Interval`,
  label: `${LABELS[light]} 간격 ${NAMES[light]}Interval`,
  pair: 'lamp',
  type: 'range',
  min: 100,
  max: 3000,
  step: 100,
  value,
  unit: 'ms',
});

/**
 * 8일차 셋째 단계: 세 불빛이 각자의 간격으로 깜빡여요 (원본 millis_traffic_independent.ino).
 * 불빛마다 마지막으로 바뀐 시각과 켜짐 여부를 따로 기억하고, else if로 묶지 않은 if 세 개로 따로 확인해요.
 */
export const millisTrafficIndependent = circuitLesson({
  id: 'millis-traffic-independent',
  title: '세 불빛을 각자의 간격으로 깜빡이기',
  tag: '신호등 예제',
  summary:
    '빨강은 0.5초, 노랑은 1초, 초록은 1.5초마다 켜짐과 꺼짐을 바꿔요. 다른 색의 차례를 기다리지 않고 각자 움직이니까 여러 불빛이 함께 켜지거나 꺼질 수 있어요.',
  tips: [
    '신호등 모듈의 왼쪽부터 Ground-GND, Red-D13, Yellow-D12, Green-D11로 이어요. 2일차(빨강 D11, 초록 D13)와 빨강·초록의 핀이 반대예요.',
    '색마다 마지막으로 바뀐 시각(`redChangedAt`…), 바뀌는 간격(`redInterval`…), 지금 켜짐 여부(`redOn`…)를 따로 기억해요.',
    '`else if`로 묶지 않고 독립된 `if` 세 개를 써요. 바꿀 때가 겹치면 같은 `loop()`에서 세 불빛을 모두 바꿀 수 있어요.',
    '이상적인 순서: 0.5초에 빨강, 1초에 노랑, 1.5초에 셋 다, 2초에 초록, 3초에 노랑만 켜져요. 간격은 한 번 바뀌는 시간이라 한 번 깜빡이는 데는 그 두 배가 걸려요.',
    '"빨강 간격"만 2000으로 바꿔 보세요. 노랑과 초록은 그대로 1초, 1.5초마다 바뀌어요.',
    '이 스케치는 시리얼로 보내는 것이 없어서, 모니터에는 핀이 바뀐 기록이 나와요.',
  ],
  checks: [
    { id: 'traffic-1', label: '빨강·노랑·초록이 각자의 간격으로 켜지고 꺼지는 것을 확인했어요.' },
    { id: 'traffic-2', label: '한 색의 간격을 바꿔도 다른 색의 간격은 유지되는 것을 확인했어요.' },
    { id: 'traffic-3', label: 'changedAt 세 개와 독립된 if문 세 개의 역할을 이해했어요.' },
  ],
  source: { day: 8, step: 'traffic', file: 'millis_traffic_independent.ino' },
  params: [interval('r', 500), interval('y', 1000), interval('g', 1500)],
  code: `// millis(): 세 불빛을 각자의 간격으로 깜빡이기
// 왼쪽부터 Ground-GND, Red-D13, Yellow-D12, Green-D11
const int redPin = 13;
const int yellowPin = 12;
const int greenPin = 11;

const unsigned long redInterval = {{redInterval}};
const unsigned long yellowInterval = {{yellowInterval}};
const unsigned long greenInterval = {{greenInterval}};

unsigned long redChangedAt = 0;
unsigned long yellowChangedAt = 0;
unsigned long greenChangedAt = 0;

bool redOn = false;
bool yellowOn = false;
bool greenOn = false;

void setup() {
  pinMode(redPin, OUTPUT);
  pinMode(yellowPin, OUTPUT);
  pinMode(greenPin, OUTPUT);
  digitalWrite(redPin, LOW);
  digitalWrite(yellowPin, LOW);
  digitalWrite(greenPin, LOW);

  unsigned long now = millis();
  redChangedAt = now;
  yellowChangedAt = now;
  greenChangedAt = now;
}

void loop() {
  unsigned long now = millis();

  if (now - redChangedAt >= redInterval) {
    redChangedAt = now;
    redOn = !redOn;
    digitalWrite(redPin, redOn ? HIGH : LOW);
  }

  if (now - yellowChangedAt >= yellowInterval) {
    yellowChangedAt = now;
    yellowOn = !yellowOn;
    digitalWrite(yellowPin, yellowOn ? HIGH : LOW);
  }

  if (now - greenChangedAt >= greenInterval) {
    greenChangedAt = now;
    greenOn = !greenOn;
    digitalWrite(greenPin, greenOn ? HIGH : LOW);
  }
}`,

  circuit: trafficCircuit(),

  program(ctx) {
    const { lamp } = ctx.devices;
    // 스케치의 전역 변수예요. 불빛마다 마지막으로 바뀐 시각과 켜짐 여부.
    const changedAt: Record<Light, number> = { r: 0, y: 0, g: 0 };
    const on: Record<Light, boolean> = { r: false, y: false, g: false };

    return createProgram(ctx, {
      setup(a) {
        for (const light of ORDER) {
          changedAt[light] = 0;
          on[light] = false;
          a.line(`pinMode(${PINS[light].pin}, OUTPUT)`);
        }
        for (const light of ORDER) {
          a.line(`digitalWrite(${PINS[light].pin}, LOW)`);
          lamp[light].set(false);
        }
        a.line('unsigned long now = millis()');
        const now = a.millis();
        for (const light of ORDER) {
          a.line(`${NAMES[light]}ChangedAt = now`);
          changedAt[light] = now;
        }
      },
      loop(a) {
        // 같은 줄이 setup()에도 있어서 두 번째 것을 가리켜요.
        a.line('unsigned long now = millis()', 1);
        const now = a.millis();
        for (const light of ORDER) {
          const name = NAMES[light];
          a.line(`if (now - ${name}ChangedAt >= ${name}Interval)`);
          if (now - changedAt[light] >= Number(a.values[`${name}Interval`])) {
            a.line(`${name}ChangedAt = now`, 1);
            changedAt[light] = now;
            a.line(`${name}On = !${name}On`);
            on[light] = !on[light];
            writeLight(a, lamp, light, on[light]);
          }
        }
      },
    });
  },
});
