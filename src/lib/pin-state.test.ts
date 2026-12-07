import { describe, expect, it } from 'vitest';
import { describePin } from './pin-state';

describe('핀 표시의 글', () => {
  it('디지털 핀은 HIGH 또는 LOW예요', () => {
    expect(describePin({ level: 1, mode: 'digital' })).toBe('HIGH');
    expect(describePin({ level: 0, mode: 'digital' })).toBe('LOW');
  });

  it('PWM 핀은 값(0~255)과 켜져 있는 시간의 비율을 함께 적어요', () => {
    const text = (value: number) => describePin({ level: value / 255, mode: 'pwm' });
    expect(text(0)).toBe('PWM 0 · 0%');
    expect(text(10)).toBe('PWM 10 · 4%');
    expect(text(100)).toBe('PWM 100 · 39%');
    expect(text(127)).toBe('PWM 127 · 50%');
    expect(text(255)).toBe('PWM 255 · 100%');
  });

  it('아날로그 핀은 전압, 서보 핀은 각도와 펄스 길이예요', () => {
    expect(describePin({ level: 0.5, mode: 'analog' })).toBe('2.50 V');
    expect(describePin({ level: 0.5, mode: 'servo' })).toBe('90° · 1.47 ms');
  });
});
