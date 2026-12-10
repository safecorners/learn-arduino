import type { Unit } from '../types';
import { doorBasic } from './door-basic';
import { doorButtonDebounce } from './door-button-debounce';
import { doorExtend } from './door-extend';
import { doorStates } from './door-states';

/** 원본: 10days-arduino의 day-09.mdx */
export const day9: Unit = {
  id: 'day-09',
  day: 9,
  title: '상태머신과 버튼 자동문',
  subtitle: '현재 상태에 따라 조건과 동작을 나눠요.',
  lessons: [doorStates, doorButtonDebounce, doorBasic, doorExtend],
};
