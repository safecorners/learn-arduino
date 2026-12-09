import type { Unit } from '../types';
import { buttonModuleRead } from './button-module-read';
import { buttonToggleDebounce } from './button-toggle-debounce';
import { buttonToggleEdge } from './button-toggle-edge';
import { millisElapsedTime } from './millis-elapsed-time';
import { millisIntervalBlink } from './millis-interval-blink';

/** 원본: 10days-arduino의 day-06.mdx. 마지막 수업은 선택 활동이에요. */
export const day6: Unit = {
  id: 'day-06',
  day: 6,
  title: '버튼과 디바운싱',
  subtitle: '누르는 순간을 발견하고, 상태를 기억해요.',
  lessons: [buttonModuleRead, buttonToggleEdge, millisElapsedTime, buttonToggleDebounce, millisIntervalBlink],
};
