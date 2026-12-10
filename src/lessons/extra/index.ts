import type { Unit } from '../types';
import { knob } from './knob';
import { parkingLight } from './parking-light';

/** 원본 수업에는 없는 수업이에요. 앞에서 배운 것을 섞어 더 해 보는 선택 활동이라 진도에 넣지 않아요. */
export const extra: Unit = {
  id: 'extra',
  title: '더 해 보기',
  lessons: [knob, parkingLight],
};
