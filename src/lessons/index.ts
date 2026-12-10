import { day1 } from './day1';
import { day2 } from './day2';
import { day3 } from './day3';
import { day4 } from './day4';
import { day5 } from './day5';
import { day6 } from './day6';
import { day7 } from './day7';
import { day8 } from './day8';
import { day9 } from './day9';
import { extra } from './extra';
import { start } from './start';
import type { Lesson, Unit } from './types';

/**
 * 수업 묶음이에요. 맨 앞의 "시작하기"(보드 알아보기) 다음에 일차 묶음을 일차 순서대로 놓고, 나머지 이름 붙은 묶음은 그 뒤에 둬요.
 * 첫 화면은 첫 번째 수업(보드 알아보기)이에요.
 * 수업을 추가하려면 그 묶음 폴더에 파일을 만들고 묶음의 lessons에 넣으면 돼요.
 * 주소는 묶음과 상관없이 /lessons/<id>예요.
 */
export const units: Unit[] = [start, day1, day2, day3, day4, day5, day6, day7, day8, day9, extra];

/** 모든 수업을 묶음 순서대로 */
export const lessons: Lesson[] = units.flatMap((unit) => unit.lessons);

/** 묶음의 짧은 이름: "1일차" 또는 묶음 제목 */
export const unitLabel = (unit: Unit) => (unit.day ? `${unit.day}일차` : unit.title);

/** 수업이 속한 묶음과 묶음 안에서의 순서(1부터) */
export function locate(lesson: Lesson): { unit: Unit; number: number } {
  for (const unit of units) {
    const i = unit.lessons.indexOf(lesson);
    if (i >= 0) return { unit, number: i + 1 };
  }
  throw new Error(`묶음에 없는 수업: ${lesson.id}`);
}
