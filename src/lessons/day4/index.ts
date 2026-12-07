import type { Unit } from '../types';
import { lightMeasure } from './light-measure';
import { lightSensorRead } from './light-sensor-read';

/** 원본: 10days-arduino의 day-04.mdx */
export const day4: Unit = {
  id: 'day-04',
  day: 4,
  title: '조도센서로 빛 읽기',
  subtitle: '눈으로 보던 밝기를 숫자로 측정하고 비교해요.',
  lessons: [lightSensorRead, lightMeasure],
};
