import type { Unit } from '../types';
import { board } from './board';

export const start: Unit = {
  id: 'start',
  title: '시작하기',
  subtitle: '코드를 쓰기 전에 보드와 친해져요.',
  lessons: [board],
};
