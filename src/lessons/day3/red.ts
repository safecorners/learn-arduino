import type { TrafficLight } from '../../circuit/devices/traffic';
import type { Arduino } from '../../sim/program';

/** 3일차 스케치가 쓰는 핀: 신호등의 빨간불을 PWM이 되는 11번 핀에 이어요. */
export const RED = { net: 'D11', pin: 'redPin', number: 11 } as const;

/**
 * `analogWrite(redPin, brightness)` 줄을 옮겨 적는 도우미예요.
 * 시리얼 모니터에는 핀에 쓴 값이 바뀔 때만 한 줄을 남겨요. 같은 값을 계속 쓰는 loop()가 기록을 가득 채우지 않게요.
 */
export function createRedWriter(lamp: TrafficLight) {
  let last: number | null = null;
  return {
    /** setup()에서 불러요. 다시 실행하면 첫 값부터 기록해요. */
    reset(): void {
      last = null;
    },
    /** nth: 스케치에서 몇 번째 analogWrite 줄인지 (0부터) */
    write(a: Arduino, value: number, nth = 0): void {
      a.line(`analogWrite(${RED.pin}, brightness)`, nth);
      lamp.r.pwm(value);
      if (value !== last) a.log(`${RED.pin}(${RED.number}) → ${value}`);
      last = value;
    },
  };
}

/**
 * for문이 조건을 확인하는 순간이에요. 그 줄을 강조하고 조건의 결과를 그대로 돌려줘요.
 * 스케치의 for문을 같은 모양으로 옮겨 적을 수 있어요:
 *
 *   for (let brightness = 0; forLine(a, 0, brightness <= 255); brightness += 5) { … }
 *
 * nth: 스케치에서 몇 번째 for문인지 (0부터)
 */
export function forLine(a: Arduino, nth: number, condition: boolean): boolean {
  a.line('for (int brightness', nth);
  return condition;
}
