import type { Unit } from '../types';
import { millisConcept } from './millis-concept';
import { millisTrafficIndependent } from './millis-traffic-independent';
import { millisTrafficRed } from './millis-traffic-red';

/** 원본: 10days-arduino의 day-08.mdx */
export const day8: Unit = {
  id: 'day-08',
  day: 8,
  title: 'millis()와 신호등',
  subtitle: '기다리지 않고 시간을 확인하며 불빛을 바꿔요.',
  lessons: [millisConcept, millisTrafficRed, millisTrafficIndependent],
};
