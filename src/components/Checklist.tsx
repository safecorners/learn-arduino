'use client';

import type { Lesson } from '@/lessons/types';
import { doneLessons, savedChecks, usePersistent } from '@/lib/persist';
import { remaining, toggleCheck, type Remaining } from '@/lib/progress';

const LEFT: Record<Remaining, string> = {
  run: '스케치를 한 번 실행하면 수업이 끝나요.',
  checks: '직접 해 본 것에 모두 체크하면 수업이 끝나요.',
  both: '스케치를 실행하고, 아래에 모두 체크하면 수업이 끝나요.',
};
const FINISHED = '수업을 끝냈어요.';

export function Checklist({ lesson, canRun }: { lesson: Lesson; canRun: boolean }) {
  const checks = usePersistent(savedChecks);
  const done = usePersistent(doneLessons);
  const ticked = checks[lesson.id] ?? [];
  const left = lesson.finish ? remaining(lesson, done, checks, canRun) : null;
  return (
    <>
      <p className="checks-intro">
        {lesson.finish ? (
          <span className="checks-left" id="checks-left" role="status">
            {left ? LEFT[left] : FINISHED}
          </span>
        ) : (
          '직접 해 본 것에 체크해요.'
        )}
      </p>
      <ul className="checks" id="lesson-checks">
        {lesson.checks.map((check) => (
          <li key={check.id}>
            <label>
              <input
                type="checkbox"
                checked={ticked.includes(check.id)}
                onChange={() => savedChecks.set(toggleCheck(savedChecks.get(), lesson.id, check.id))}
              />
              <span>{check.label}</span>
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}
