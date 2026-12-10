import { button } from '../../circuit/devices/button';
import type { ServoMotor } from '../../circuit/devices/servo';
import { stateDiagram } from '../../circuit/devices/state-diagram';
import type { Arduino } from '../../sim/program';
import type { DiagramState, DoorStateName, Transition } from '../../circuit/devices/state-diagram';
import type { StateDiagramHandle } from '../../circuit/devices/state-diagram';
import type { Param, RangeParam } from '../types';
import { angleParam, pulseMs, servoParts } from '../day7/servo-circuit';

export { BOUNCE, PRESS, PRESSED_LEVEL, pressedLevel } from '../day6/circuit';

/** 버튼 모듈의 S를 잇는 핀 (6일차와 같아요) */
export const BUTTON_PIN = 'D7';

/** 같은 값이 이 시간 동안 유지되어야 버튼의 상태로 확정해요 (스케치의 debounceTime) */
export const DEBOUNCE: RangeParam = {
  key: 'debounceMs',
  pair: 'button',
  label: '디바운싱 시간 debounceTime',
  type: 'range',
  min: 0,
  max: 100,
  step: 5,
  value: 30,
  unit: 'ms',
};

/** 문이 열려 있는 시간 (스케치의 openDuration) */
export const OPEN_DURATION: RangeParam = {
  key: 'openDuration',
  pair: 'servo',
  label: '열려 있는 시간 openDuration',
  type: 'range',
  min: 1000,
  max: 6000,
  step: 500,
  value: 3000,
  unit: 'ms',
};

/** 닫힘·열림 각도 (스케치의 closedAngle, openAngle) */
export const CLOSED_ANGLE: Param = angleParam('closedAngle', '닫힘 각도 closedAngle', 30);
export const OPEN_ANGLE: Param = angleParam('openAngle', '열림 각도 openAngle', 90);

/** 버튼 하나 (둘째 수업) */
export const buttonOnly = () => ({ button: button({ s: BUTTON_PIN }) });

/** 서보 문(D9, 건전지 팩, 공통 GND)과 3D 화면 위에 붙은 상태 전이도 판. 스케치 없는 첫 수업의 회로예요. */
export const doorParts = () => ({
  ...servoParts(['closedAngle', 'openAngle']),
  diagram: stateDiagram(),
});

/** 자동문의 회로: 버튼(D7)과 서보 문, 상태 전이도 */
// 버튼의 풀다운 저항은 건전지 팩의 공통 GND 선이 이미 GND에 이어 둔 레일에 꽂아서, GND 선을 더 꽂지 않아요.
export const doorCircuit = () => ({ ...doorParts(), button: button({ s: BUTTON_PIN }, { ground: 'rail' }) });
export type DoorCircuit = ReturnType<typeof doorCircuit>;

/** doorServo.write(각도): 각도가 바뀌면 실행 기록에 남겨요. */
export function writeDoor(a: Arduino, motor: ServoMotor, deg: number): void {
  const before = motor.angle;
  motor.write(deg);
  if (motor.angle !== before) a.log(`doorServo.write(${motor.angle}) · 펄스 ${pulseMs(motor.angle ?? 0).toFixed(2)} ms`);
}

/** 지나간 화살표를 밝혀 두는 시간(ms). 그 뒤로는 지금 상태만 칠해요. */
export const FIRED_MS = 1200;

/**
 * 스케치 수업에서 전이도에 보여 줄 값: 지금 상태와 방금 지나간 화살표, 판 아랫줄.
 * 열린 동안에는 8일차처럼 경과 시간과 열려 있는 시간의 비교를 적어요.
 */
export function liveDiagram(
  extend: boolean,
  state: DoorStateName,
  fired: Transition | null,
  now: number,
  openedAt: number,
  duration: number,
): DiagramState {
  if (state === 'CLOSED') {
    return { extend, state, fired, duration, note: { text: 'doorState = CLOSED · 버튼의 새 눌림을 기다려요', color: '#463d34' } };
  }
  const elapsed = Math.floor(Math.max(0, now - openedAt) / 100) * 100;
  const passed = elapsed >= duration;
  return {
    extend,
    state,
    fired,
    duration,
    note: { text: `now − openedAt = ${elapsed}ms ${passed ? '≥' : '<'} `, color: '#1f6f68', tail: { text: `${duration}ms`, color: '#7a4bb0' } },
  };
}

/**
 * 전이도에 값을 넘기는 창구. 글자가 바뀔 때만 다시 그려요(매 화면 글자를 새로 만들지 않아요).
 * 열린 뒤 지난 시간은 100ms 단위로 적어요.
 */
export function diagramFeed(diagram: StateDiagramHandle) {
  let last = '';
  return (state: DiagramState) => {
    const key = JSON.stringify(state);
    if (key === last) return;
    last = key;
    diagram.show(state);
  };
}
