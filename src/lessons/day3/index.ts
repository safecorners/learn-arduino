import type { Unit } from '../types';
import { pwmBreathe } from './pwm-breathe';
import { pwmBrightness } from './pwm-brightness';
import { pwmFadeUp } from './pwm-fade-up';

/** 원본: 10days-arduino의 day-03.mdx */
export const day3: Unit = {
  id: 'day-03',
  day: 3,
  title: 'PWM과 숨쉬는 LED',
  subtitle: '밝기 값을 바꾸고, 반복으로 부드러운 빛을 만들어요.',
  lessons: [pwmBrightness, pwmFadeUp, pwmBreathe],
};
