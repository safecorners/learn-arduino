import type { Light, TrafficLight } from '../../circuit/devices/traffic';
import type { Arduino } from '../../sim/program';

/** 2일차 스케치가 불빛마다 쓰는 핀과 이름. ms: 켜져 있는 시간을 담는 실험 값의 이름 */
export const LIGHTS = {
  r: { net: 'D11', pin: 'redPin', number: 11, name: '빨강', ms: 'redMs' },
  y: { net: 'D12', pin: 'yellowPin', number: 12, name: '노랑', ms: 'yellowMs' },
  g: { net: 'D13', pin: 'greenPin', number: 13, name: '초록', ms: 'greenMs' },
} as const satisfies Record<Light, { net: string; pin: string; number: number; name: string; ms: string }>;

/** digitalWrite(<핀 이름>, HIGH 또는 LOW) 한 줄을 실행해요. */
export function write(a: Arduino, lamp: TrafficLight, light: Light, on: boolean): void {
  const { pin, number } = LIGHTS[light];
  const level = on ? 'HIGH' : 'LOW';
  a.line(`digitalWrite(${pin}, ${level})`);
  lamp[light].set(on);
  a.log(`${pin}(${number}) → ${level}`);
}
