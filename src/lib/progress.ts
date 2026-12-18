import type { Lesson } from '@/lessons/types';

/** 수업 id → 체크해 둔 확인 항목의 id */
export type CheckState = Record<string, string[]>;

/** 수업에서 체크한 확인 항목의 수. 수업에 없는 id(예전 항목)는 세지 않아요. */
export function checkedCount(lesson: Lesson, checks: CheckState): number {
  const ticked = checks[lesson.id] ?? [];
  return lesson.checks.filter((check) => ticked.includes(check.id)).length;
}

/** 끝내려면 남은 일: 실행(run), 확인 항목(checks), 둘 다(both) */
export type Remaining = 'run' | 'checks' | 'both';

/**
 * 수업을 끝내려면 남은 일이에요. 다 했으면 null이에요.
 * 스케치가 있는 수업은 한 번 실행해 보면, 스케치가 없는 수업은 확인 항목을 모두 체크하면 끝이에요.
 * finish가 'run-and-checks'인 수업은 둘 다 해야 끝나요. 순서는 상관없어요.
 * canRun: 이 브라우저에서 실행할 수 있는지. 3D 화면을 열지 못하면 실행할 수 없어서, 모든 수업이 스케치가 없는 수업처럼 확인만으로 끝나요.
 */
export function remaining(lesson: Lesson, done: readonly string[], checks: CheckState, canRun = true): Remaining | null {
  const needsRun = lesson.code !== undefined && canRun;
  const needsChecks = !needsRun || lesson.finish === 'run-and-checks';
  const run = needsRun && !done.includes(lesson.id);
  const check = needsChecks && checkedCount(lesson, checks) < lesson.checks.length;
  if (run && check) return 'both';
  if (run) return 'run';
  return check ? 'checks' : null;
}

/** 수업을 끝냈는지: 남은 일이 없으면 끝이에요. */
export function isComplete(lesson: Lesson, done: readonly string[], checks: CheckState, canRun = true): boolean {
  return remaining(lesson, done, checks, canRun) === null;
}

/** 진도: 수업 가운데 끝낸 수 */
export function progressOf(lessons: readonly Lesson[], done: readonly string[], checks: CheckState, canRun = true) {
  return { done: lessons.filter((lesson) => isComplete(lesson, done, checks, canRun)).length, total: lessons.length };
}

/** 확인 항목 하나를 체크하거나 푼 새 상태 */
export function toggleCheck(checks: CheckState, lessonId: string, checkId: string): CheckState {
  const ticked = checks[lessonId] ?? [];
  const next = ticked.includes(checkId) ? ticked.filter((id) => id !== checkId) : [...ticked, checkId];
  return { ...checks, [lessonId]: next };
}
