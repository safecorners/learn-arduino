import { describe, expect, it } from 'vitest';
import { printFloat } from './print';

describe('printFloat', () => {
  it('소수 첫째 자리까지 반올림해요: Serial.println(distance, 1)', () => {
    expect(printFloat((1747 * 0.034) / 2, 1)).toBe('29.7');
    expect(printFloat(19.79, 1)).toBe('19.8');
    expect(printFloat(9.94, 1)).toBe('9.9');
    expect(printFloat(30, 1)).toBe('30.0');
  });

  it('자릿수를 주지 않으면 둘째 자리까지예요', () => {
    expect(printFloat(3.14159)).toBe('3.14');
  });

  it('음수와 0자리', () => {
    expect(printFloat(-2.46, 1)).toBe('-2.5');
    expect(printFloat(7.6, 0)).toBe('8');
  });
});
