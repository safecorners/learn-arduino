import { trafficLight, type Light, type TrafficLight } from '../../circuit/devices/traffic';
import type { Arduino } from '../../sim/program';

/**
 * 8일차의 핀: 원본대로 R-D13, Y-D12, G-D11이에요.
 * 2일차(R-D11, G-D13)와 빨강·초록이 반대라서 수업 안내에 적어요.
 */
export const PINS = {
  r: { net: 'D13', pin: 'redPin', number: 13, on: 'redOn' },
  y: { net: 'D12', pin: 'yellowPin', number: 12, on: 'yellowOn' },
  g: { net: 'D11', pin: 'greenPin', number: 11, on: 'greenOn' },
} as const satisfies Record<Light, { net: string; pin: string; number: number; on: string }>;

/** 빨간불 하나 (첫째·둘째 수업) */
export const redCircuit = () => ({ lamp: trafficLight({ r: PINS.r.net }) });

/** 세 불빛 (셋째 수업) */
export const trafficCircuit = () => ({ lamp: trafficLight({ r: PINS.r.net, y: PINS.y.net, g: PINS.g.net }) });

/** digitalWrite(<핀>, <켜짐> ? HIGH : LOW) 한 줄을 실행하고, Serial이 없는 스케치의 실행 기록에 남겨요. */
export function writeLight(a: Arduino, lamp: TrafficLight, light: Light, on: boolean, record = true): void {
  const { pin, number, on: state } = PINS[light];
  a.line(`digitalWrite(${pin}, ${state} ? HIGH : LOW)`);
  lamp[light].set(on);
  if (record) a.log(`${pin}(${number}) → ${on ? 'HIGH' : 'LOW'}`);
}
