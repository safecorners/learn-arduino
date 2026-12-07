import type { Unit } from '../types';
import { trafficPattern } from './traffic-pattern';
import { trafficRedBlink } from './traffic-red-blink';
import { trafficSequence } from './traffic-sequence';

/** 원본: 10days-arduino의 day-02.mdx */
export const day2: Unit = {
  id: 'day-02',
  day: 2,
  title: '코드로 신호등 켜기',
  subtitle: '켜고 끄는 명령을 연결해, 나만의 순서를 만들어요.',
  lessons: [trafficRedBlink, trafficSequence, trafficPattern],
};
