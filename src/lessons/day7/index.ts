import type { Unit } from '../types';
import { activeBuzzer } from './active-buzzer';
import { parkingAlarm } from './parking-alarm';
import { sonarLesson } from './sonar';

/** 원본: 10days-arduino의 day-07.mdx. 선택 활동(서보 예제 셋)은 변경 7b에서 더해요. */
export const day7: Unit = {
  id: 'day-07',
  day: 7,
  title: '초음파 센서와 부저',
  subtitle: '거리를 측정하고, 소리로 알려줘요.',
  lessons: [sonarLesson, activeBuzzer, parkingAlarm],
};
