import { lightSensor, type LightSensor } from '../../circuit/devices/light-sensor';
import { trafficLight, type TrafficLight } from '../../circuit/devices/traffic';
import type { DeviceSpec } from '../../circuit/types';
import type { Arduino } from '../../sim/program';
import { SENSOR_PIN } from '../day4/sketch';
import type { Param, Values } from '../types';

/** 5일차의 세 수업이 함께 쓰는 회로의 모양: 조도센서와 신호등(빨간불) */
export type StreetlightCircuit = { sensor: DeviceSpec<LightSensor>; lamp: DeviceSpec<TrafficLight> };

/** 가로등 노릇을 하는 빨간불의 핀 */
export const RED_PIN = 'D11';

/** 브레드보드에서 빨간 LED 회로가 시작하는 칸. 센서 회로(12~17칸)의 점퍼선과 붙어 보이지 않게 오른쪽으로 옮겼어요. */
const LAMP_AT = 14;

/**
 * 5일차의 회로: 4일차의 조도센서(A0)에 2일차의 빨간불(D11)을 더해요.
 * 입력 장치와 출력 장치를 한 보드에 함께 잇는 첫 회로예요. 세 수업이 이 선언 하나를 써요.
 * 브레드보드 보기에서는 빨간 LED 회로가 위쪽 절반에, 센서 회로가 아래쪽 절반에 놓여요.
 */
export const streetlightCircuit = (): StreetlightCircuit => ({
  sensor: lightSensor({ ao: SENSOR_PIN }),
  lamp: trafficLight({ r: RED_PIN }, { at: LAMP_AT }),
});

/** 어둠을 판단하는 기준값. 스케치의 `const int threshold`가 돼요. */
export const THRESHOLD: Param = {
  key: 'threshold',
  pair: 'lamp',
  label: '기준값 threshold',
  type: 'range',
  min: 0,
  max: 1020,
  step: 10,
  value: 500,
};

/** 조건식의 부등호. 고른 기호가 스케치의 `if (lightValue ? threshold)`에 들어가요. */
export const COMPARE: Param = {
  key: 'compare',
  pair: 'lamp',
  label: '조건식의 부등호',
  type: 'choice',
  value: 'lt',
  options: [
    {
      value: 'lt',
      label: '<',
      note: '센서값이 기준값보다 작을 때 켜요. 어두울 때 값이 작아지는 센서에 맞아요.',
      code: '<',
    },
    {
      value: 'gt',
      label: '>',
      note: '센서값이 기준값보다 클 때 켜요. 어두울 때 값이 커지는 센서에 맞아요.',
      code: '>',
    },
  ],
};

/** 원본 스케치는 0.1초마다 읽어요. 늘리면 실행 줄을 따라가기 쉬워요. */
export const INTERVAL: Param = {
  key: 'intervalMs',
  pair: 'sensor',
  label: '읽는 간격',
  type: 'range',
  min: 100,
  max: 2000,
  step: 100,
  value: 100,
  unit: 'ms',
};

/** 스케치의 조건식 `lightValue < threshold` (또는 `>`)를 지금 실험 값으로 계산해요. */
export function conditionHolds(values: Values, lightValue: number): boolean {
  const threshold = Number(values.threshold);
  return values.compare === 'gt' ? lightValue > threshold : lightValue < threshold;
}

/**
 * if/else를 옮겨 쓴 것: 조건이 참이면 빨간불을 켜고, 아니면 꺼요.
 * lowNth: 스케치에서 `digitalWrite(redPin, LOW)`가 나오는 줄 가운데 else 쪽이 몇 번째인지 (0부터)
 */
export function switchLamp(a: Arduino, lamp: TrafficLight, lightValue: number, lowNth = 0): boolean {
  a.line('if (lightValue');
  const on = conditionHolds(a.values, lightValue);
  if (on) {
    a.line('digitalWrite(redPin, HIGH)');
  } else {
    a.line('digitalWrite(redPin, LOW)', lowNth);
  }
  lamp.r.set(on);
  return on;
}
