import { batteryPack } from '../../circuit/devices/battery-pack';
import { servo, type ServoMotor } from '../../circuit/devices/servo';
import type { DeviceSpec } from '../../circuit/types';
import type { Arduino } from '../../sim/program';
import type { Param } from '../types';

/** 서보 신호선의 핀. 세 예제가 함께 써요. */
export const SERVO_PIN = 'D9';

/** 서보와 그 전원: 건전지 팩(뒤쪽 레일) + 서보. range: 각도판에 칠할 두 실험 값 */
export const servoParts = (range: [string, string]): { battery: DeviceSpec<null>; servo: DeviceSpec<ServoMotor> } => ({
  battery: batteryPack(),
  servo: servo({ sig: SERVO_PIN }, { range }),
});

/** 각도를 담는 스케치 값 (0~180°, 5°씩). 서보가 가는 각도라서 서보의 조작 카드에도 보여요. */
export const angleParam = (key: string, label: string, value: number, { min = 0, max = 180 } = {}): Param => ({
  key,
  label,
  pair: 'servo',
  type: 'range',
  min,
  max,
  step: 5,
  value,
  unit: '°',
});

/** 서보의 펄스 길이(ms): Servo 라이브러리는 0°에 0.544ms, 180°에 2.4ms를 보내요. */
export const pulseMs = (deg: number) => 0.544 + (deg / 180) * 1.856;

/** myServo.write(각도)를 옮겨 쓴 것. 각도가 바뀌면 실행 기록에 남겨요. */
export function writeServo(a: Arduino, motor: ServoMotor, deg: number, log = false): void {
  const before = motor.angle;
  motor.write(deg);
  if (log && motor.angle !== before) a.log(`myServo.write(${motor.angle}) · 펄스 ${pulseMs(motor.angle ?? 0).toFixed(2)} ms`);
}

/**
 * 아두이노의 map(): long 정수로 계산하고 나눗셈은 0 쪽으로 버려요.
 * (x - inMin) * (outMax - outMin) / (inMax - inMin) + outMin
 */
export function arduinoMap(x: number, inMin: number, inMax: number, outMin: number, outMax: number): number {
  return Math.trunc(((x - inMin) * (outMax - outMin)) / (inMax - inMin)) + outMin;
}

/** 아두이노의 constrain(x, a, b) */
export const constrain = (x: number, low: number, high: number) => (x < low ? low : x > high ? high : x);
