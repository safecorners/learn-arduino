import { day1 } from './day1';
import { start } from './start';
import type { Lesson, Unit } from './types';

export const units: Unit[] = [start, day1];

export const lessons: Lesson[] = units.flatMap((unit) => unit.lessons);

export const unitLabel = (unit: Unit) => (unit.day ? `${unit.day}일차` : unit.title);

export function locate(lesson: Lesson): { unit: Unit; number: number } {
  for (const unit of units) {
    const i = unit.lessons.indexOf(lesson);
    if (i >= 0) return { unit, number: i + 1 };
  }
  throw new Error(`묶음에 없는 수업: ${lesson.id}`);
}
