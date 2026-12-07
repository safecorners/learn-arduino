import type { Lesson } from '@/lessons/types';

/** 수업 id → 체크해 둔 확인 항목의 id */
export type CheckState = Record<string, string[]>;

/** 수업에서 체크한 확인 항목의 수. 수업에 없는 id(예전 항목)는 세지 않아요. */
export function checkedCount(lesson: Lesson, checks: CheckState): number {
  const ticked = checks[lesson.id] ?? [];
  return (lesson.checks ?? []).filter((check) => ticked.includes(check.id)).length;
}

/**
 * 수업을 끝냈는지예요.
 * 스케치가 있는 수업은 한 번 실행해 보면, 스케치가 없는 수업은 확인 항목을 모두 체크하면 끝이에요.
 */
export function isComplete(lesson: Lesson, done: readonly string[], checks: CheckState): boolean {
  if (lesson.code !== undefined) return done.includes(lesson.id);
  const total = lesson.checks?.length ?? 0;
  return total > 0 && checkedCount(lesson, checks) === total;
}

/** 진도: 선택 활동을 뺀 수업 가운데 끝낸 수 */
export function progressOf(lessons: readonly Lesson[], done: readonly string[], checks: CheckState) {
  const required = lessons.filter((lesson) => !lesson.optional);
  return { done: required.filter((lesson) => isComplete(lesson, done, checks)).length, total: required.length };
}

/** 확인 항목 하나를 체크하거나 푼 새 상태 */
export function toggleCheck(checks: CheckState, lessonId: string, checkId: string): CheckState {
  const ticked = checks[lessonId] ?? [];
  const next = ticked.includes(checkId) ? ticked.filter((id) => id !== checkId) : [...ticked, checkId];
  return { ...checks, [lessonId]: next };
}
