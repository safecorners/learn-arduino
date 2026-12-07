import type { Unit } from '../types';
import { knob } from './knob';
import { servo } from './servo';

/** 원본 수업에는 없지만 이 앱에 있던 수업이에요. */
export const extra: Unit = {
  id: 'extra',
  title: '더 해 보기',
  lessons: [knob, servo],
};
