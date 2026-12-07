import { lightSensor } from '../../circuit/devices/light-sensor';
import { circuitLesson, type Values } from '../types';
import { COVER, INTERVAL, LIGHT_READ_SKETCH, lightReadProgram, readLight, SENSOR_PIN } from './sketch';

/** 측정 기록의 상황. 원본 표의 네 줄이에요 ("손으로"는 이 화면의 가림판으로 바꿨어요). */
export const SITUATIONS = [
  { id: 'room', label: '교실의 평소 밝기' },
  { id: 'covered', label: '가림판으로 가렸을 때' },
  { id: 'torch', label: '손전등을 비췄을 때' },
  { id: 'window', label: '창가에 놓았을 때' },
];

/**
 * 지금 실험 값이 어느 상황인지: 가림판을 끝까지 덮으면 "가렸을 때", 완전히 치우면 주변 밝기의 상황이에요.
 * 반만 가린 동안의 값은 어느 상황에도 넣지 않아요.
 */
export function situationOf(values: Values): string | null {
  const cover = Number(values.cover);
  if (cover >= 100) return 'covered';
  return cover <= 0 ? String(values.ambient) : null;
}

/**
 * 4일차 둘째 단계: 여러 상황에서 값을 여러 번 읽어 범위를 기록하고, 기준값을 정해요.
 * 원본 단계에 스케치는 없고 "앞 단계의 코드를 그대로 사용"해요. 원본의 종이 표는 "측정 기록" 표가 대신해요.
 */
export const lightMeasure = circuitLesson({
  id: 'light-measure',
  title: '밝을 때와 어두울 때 비교하기',
  tag: '측정과 기록',
  summary:
    '한 번 읽은 숫자보다 여러 번 읽은 범위가 더 믿을 만해요. 앞 수업의 스케치를 그대로 쓰면서 교실, 가렸을 때, 손전등, 창가의 값을 여러 번 읽어 기록하고, 밝을 때와 어두울 때 사이에서 나만의 기준값을 정해요.',
  tips: [
    '스케치는 앞 수업과 같아요. 실행한 채로 주변 밝기와 가림판을 바꾸면, 읽은 값이 "측정 기록" 표의 그 상황 줄에 모여요.',
    '상황마다 세 번 이상 읽어요. 표에는 읽은 횟수와 가장 작은 값 ~ 가장 큰 값이 나와요.',
    '가림판은 끝까지 덮거나(100%) 완전히 치워야(0%) 기록돼요. 반만 가린 값은 어느 상황에도 넣지 않아요.',
    '어두울 때 숫자가 커지는지 작아지는지 표에서 확인해 보세요.',
    '평소 밝기와 가렸을 때의 범위 사이에서 기준값(임계값)을 하나 정해요. 5일차에는 이 기준값으로 어두워지면 켜지는 가로등을 만들어요.',
    '여기서 나온 값은 이 화면의 센서 값이에요. 실제 센서는 자리의 밝기와 모듈에 따라 값이 달라서, 친구와 기준값이 다른 것이 당연해요.',
    '표는 수업을 떠나면 지워져요. 다음 수업에서 쓸 값은 종이나 노트에 옮겨 적어 두세요.',
    'Arduino IDE의 시리얼 플로터를 115200 baud로 열면 같은 값을 그래프로 볼 수 있어요. 센서를 가렸다 열 때 그래프가 어느 쪽으로 움직이는지 보세요.',
  ],
  checks: [
    { id: 'measure-1', label: '밝을 때와 가렸을 때의 값을 여러 번 측정해 기록했어요.' },
    { id: 'measure-2', label: '어두울 때 값이 커지는지 작아지는지 확인했어요.' },
    { id: 'measure-3', label: '두 측정값 사이에서 기준값을 정하고 이유를 적었어요.' },
  ],
  source: { day: 4, step: 'measure' },
  params: [
    {
      key: 'ambient',
      label: '주변 밝기',
      type: 'choice',
      value: 'room',
      options: [
        { value: 'room', label: '교실', note: '교실의 평소 밝기예요.' },
        { value: 'torch', label: '손전등', note: '센서 바로 위에서 손전등을 비춰요.' },
        { value: 'window', label: '창가', note: '햇빛이 드는 창가에 놓았어요.' },
      ],
    },
    COVER,
    { key: 'threshold', label: '내가 정한 기준값', type: 'range', min: 0, max: 1020, step: 10, value: 500 },
    INTERVAL,
  ],
  code: LIGHT_READ_SKETCH,
  measure: {
    rows: SITUATIONS,
    row: situationOf,
    read: readLight,
    hint: '가림판을 끝까지 덮거나(100%) 완전히 치우면(0%) 읽은 값이 기록돼요.',
    threshold: { key: 'threshold', between: ['covered', 'room'] },
  },

  circuit: { sensor: lightSensor({ ao: SENSOR_PIN }) },
  program: lightReadProgram,
});
