import type { Unit } from '../types';
import { board } from './board';

/** 1일차 앞의 묶음: 코드를 쓰기 전에 보드를 둘러봐요. 원본 수업에는 없는 단계예요. */
export const start: Unit = {
  id: 'start',
  title: '시작하기',
  subtitle: '코드를 쓰기 전에 보드와 친해져요.',
  lessons: [board],
};
