import type { Lesson } from '@/lessons/types';

export type LessonId = string;
type CheckId = string;

export type CheckState = Record<LessonId, CheckId[]>;

export function checkedCount(lesson: Lesson, checks: CheckState): number {
  const ticked = checks[lesson.id] ?? [];
  return lesson.checks.filter((check) => ticked.includes(check.id)).length;
}

export type Remaining = 'run' | 'checks' | 'both';

export function remaining(lesson: Lesson, done: readonly LessonId[], checks: CheckState, canRun = true): Remaining | null {
  const needsRun = lesson.code !== undefined && canRun;
  const needsChecks = !needsRun || lesson.finish === 'run-and-checks';
  const run = needsRun && !done.includes(lesson.id);
  const check = needsChecks && checkedCount(lesson, checks) < lesson.checks.length;
  if (run && check) return 'both';
  if (run) return 'run';
  return check ? 'checks' : null;
}

export function isComplete(lesson: Lesson, done: readonly LessonId[], checks: CheckState, canRun = true): boolean {
  return remaining(lesson, done, checks, canRun) === null;
}

export function progressOf(lessons: readonly Lesson[], done: readonly LessonId[], checks: CheckState, canRun = true) {
  return { done: lessons.filter((lesson) => isComplete(lesson, done, checks, canRun)).length, total: lessons.length };
}

export function toggleCheck(checks: CheckState, lessonId: LessonId, checkId: CheckId): CheckState {
  const ticked = checks[lessonId] ?? [];
  const next = ticked.includes(checkId) ? ticked.filter((id) => id !== checkId) : [...ticked, checkId];
  return { ...checks, [lessonId]: next };
}
