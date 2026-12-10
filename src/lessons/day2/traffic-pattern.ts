import { trafficLight, type Light } from '../../circuit/devices/traffic';
import { createProgram } from '../../sim/program';
import { circuitLesson, type ChoiceOption, type Value, type Values } from '../types';
import { LIGHTS, write } from './lights';

/** 고를 수 있는 순서 여섯 가지. 처음 것이 앞 수업(traffic_sequence.ino)의 순서예요. */
const ORDERS = ['rgy', 'ryg', 'gyr', 'gry', 'yrg', 'ygr'] as const;

/** 순서 값("rgy")을 불빛의 목록으로. 모르는 값이면 처음 순서예요. */
function lightsOf(order: Value | undefined): Light[] {
  const known = ORDERS.find((value) => value === order) ?? ORDERS[0];
  return [...known] as Light[];
}

/** 불빛 하나의 "켜기 → 기다리기 → 끄기" 묶음. 시간은 실험 값 자리로 남겨 둬요. */
const block = (light: Light) => {
  const { pin, ms } = LIGHTS[light];
  return `  digitalWrite(${pin}, HIGH);\n  delay({{${ms}}});\n  digitalWrite(${pin}, LOW);`;
};

const orderOptions: ChoiceOption[] = ORDERS.map((value) => {
  const lights = lightsOf(value);
  return {
    value,
    label: lights.map((light) => LIGHTS[light].name).join(' → '),
    code: lights.map(block).join('\n\n'),
  };
});

const seconds = (ms: Value | undefined) => Number(ms) / 1000;

/**
 * 스케치 머리의 주석에 적는 계획이에요. 원본 글의 계획표처럼 순서와 시간, 모두 쉬는 시간을 적어요.
 * 한 줄에 다 적으면 코드 창보다 길어져서 두 줄로 나눠요.
 *   plan: "초록 3초 → 노랑 1초 → 빨강 3초"
 *   restPlan: "0.5초" 또는 "없음"
 */
function planOf(values: Values): Values {
  const steps = lightsOf(values.order).map((light) => `${LIGHTS[light].name} ${seconds(values[LIGHTS[light].ms])}초`);
  return { plan: steps.join(' → '), restPlan: values.rest === 'on' ? `${seconds(values.restMs)}초` : '없음' };
}

const time = (key: string, label: string, value: number) =>
  ({ key, label, pair: 'lamp', type: 'range', min: 500, max: 5000, step: 500, value, unit: 'ms' }) as const;

/**
 * 2일차 셋째 단계: 순서와 시간을 먼저 정하고 그대로 스케치를 만들어요.
 * 원본에는 이 단계의 스케치가 없어요. 원본 글의 계획표(순서, 시간, 모두 쉬는 시간)를 실험 값으로 옮겼고,
 * 기본값의 스케치는 핀 이름 선언부터 앞 수업(traffic_sequence.ino)과 같아요.
 */
export const trafficPattern = circuitLesson({
  id: 'traffic-pattern',
  title: '나만의 신호 패턴 만들기',
  tag: '직접 바꾸기',
  summary:
    '기다리는 시간과 명령의 순서를 바꿔 나만의 신호 패턴을 만들어요. 새 문법을 더하지 않아도 순서와 시간만으로 다른 패턴이 돼요. 먼저 계획을 정하고, 실행하기 전에 어떻게 켜질지 예상해 보세요.',
  tips: [
    '코드를 바꾸기 전에 순서와 시간을 먼저 글로 적어요. 스케치 맨 위의 주석이 지금 고른 계획이에요.',
    '"켜기 → 기다리기 → 끄기" 세 줄을 한 묶음으로 생각해요. 순서를 바꾸면 이 묶음이 통째로 자리를 옮겨요.',
    '시간은 초를 밀리초로 바꿔 적어요. 1초는 1000, 0.5초는 500이에요.',
    '"모두 쉬는 시간"을 넣으면 마지막 불빛을 끈 뒤에 `delay()`가 하나 더 생겨요. 모든 불빛이 꺼진 채로 기다려요.',
    '실행하기 전에 예상한 패턴을 말해 보고, 실제 불빛과 비교해요.',
    '불빛이 예상과 다르면 R·Y·G와 11번·12번·13번 핀의 선을 먼저 확인해요. 다음으로 `HIGH`와 `LOW`, 기다리는 시간, 명령의 순서를 확인해요.',
    '"복사"한 스케치를 실제 보드에 올려 같은 패턴이 나오는지 확인해 보세요.',
  ],
  checks: [
    { id: 'pattern-1', label: '바꿀 순서와 시간을 먼저 글로 적었어요.' },
    { id: 'pattern-2', label: '예상한 패턴이 나오도록 코드를 수정하고 업로드했어요.' },
  ],
  source: { day: 2, step: 'pattern' },
  params: [
    { key: 'order', label: '켜지는 순서', type: 'choice', value: ORDERS[0], options: orderOptions },
    time('redMs', '빨간불 시간', 3000),
    time('greenMs', '초록불 시간', 3000),
    time('yellowMs', '노란불 시간', 1000),
    {
      key: 'rest',
      label: '모두 쉬는 시간',
      type: 'choice',
      value: 'none',
      options: [
        { value: 'none', label: '없음', note: '마지막 불빛을 끄면 바로 처음으로 돌아가요.', code: '' },
        {
          value: 'on',
          label: '넣기',
          note: '마지막 불빛을 끈 뒤, 모든 불빛이 꺼진 채로 기다려요.',
          code: '\n\n  delay({{restMs}});   // 모든 불빛을 끈 채로 쉬기',
        },
      ],
    },
    {
      key: 'restMs',
      pair: 'lamp',
      label: '쉬는 시간',
      type: 'range',
      min: 500,
      max: 3000,
      step: 500,
      value: 1000,
      unit: 'ms',
      showIf: { key: 'rest', value: 'on' },
    },
  ],
  derive: planOf,
  code: `// 2일차: 나만의 신호 패턴
// {{plan}}
// 모두 쉬는 시간: {{restPlan}}
const int redPin = 11;
const int yellowPin = 12;
const int greenPin = 13;

void setup() {
  pinMode(redPin, OUTPUT);
  pinMode(yellowPin, OUTPUT);
  pinMode(greenPin, OUTPUT);
}

void loop() {
{{order}}{{rest}}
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
        // 한 바퀴는 시작할 때의 순서로 끝까지 돌아요. 실행 중에 순서를 바꾸면 다음 바퀴부터 새 순서예요.
        for (const light of lightsOf(a.values.order)) {
          write(a, lamp, light, true);
          // 기다리는 줄은 지금 보이는 스케치에서 이 불빛의 delay가 몇 번째인지로 찾아요.
          const nth = lightsOf(a.values.order).indexOf(light);
          yield* a.delay(Number(a.values[LIGHTS[light].ms]), 'delay(', nth);
          write(a, lamp, light, false);
        }
        // 쉬는 delay는 세 불빛의 delay 다음, 네 번째예요.
        if (a.values.rest === 'on') yield* a.delay(Number(a.values.restMs), 'delay(', 3);
      },
    });
  },
});
