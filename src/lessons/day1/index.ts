import type { Unit } from '../types';
import { blink } from './blink';
import { circuit } from './circuit';
import { meet } from './meet';

/** 원본: 10days-arduino의 day-01.mdx */
export const day1: Unit = {
  id: 'day-01',
  day: 1,
  title: '회로와 첫 업로드',
  subtitle: '전기가 흐르는 길을 만들고, 첫 코드를 보내요.',
  lessons: [circuit, meet, blink],
};
