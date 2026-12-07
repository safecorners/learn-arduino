import type { Unit } from '../types';
import { smartLightCondition } from './smart-light-condition';
import { smartLightMeasure } from './smart-light-measure';
import { smartStreetlight } from './smart-streetlight';

/** 원본: 10days-arduino의 day-05.mdx */
export const day5: Unit = {
  id: 'day-05',
  day: 5,
  title: '조건문과 스마트 가로등',
  subtitle: '내가 정한 기준으로, 어두워지면 불을 켜요.',
  lessons: [smartLightMeasure, smartLightCondition, smartStreetlight],
};
