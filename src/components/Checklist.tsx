'use client';

import type { Lesson } from '@/lessons/types';
import { doneLessons, savedChecks, usePersistent } from '@/lib/persist';
import { remaining, toggleCheck, type Remaining } from '@/lib/progress';

/** 끝내려면 남은 일을 알리는 한 줄. 좁은 패널에서도 한 줄에 들어가는 길이예요. */
const LEFT: Record<Remaining, string> = {
  run: '스케치를 한 번 실행하면 수업이 끝나요.',
  checks: '직접 해 본 것에 모두 체크하면 수업이 끝나요.',
  both: '스케치를 실행하고, 아래에 모두 체크하면 수업이 끝나요.',
};
/** 다 했을 때 같은 자리에 나오는 말 */
const FINISHED = '수업을 끝냈어요.';

/**
 * 수업에서 직접 해 보고 표시하는 확인 항목. 체크는 브라우저에 남아요.
 * 실행과 확인을 모두 해야 끝나는 수업(finish)에서는 목록 위의 안내 자리에 남은 일을, 다 하면 끝냈다고 알려 줘요.
 * 늘 같은 자리의 한 줄이라서 낮은 창에서도 보이고, 글이 바뀌어도 목록이 움직이지 않아요.
 */
export function Checklist({ lesson, canRun }: { lesson: Lesson; /** 이 브라우저에서 스케치를 실행할 수 있는지 */ canRun: boolean }) {
  const checks = usePersistent(savedChecks);
  const done = usePersistent(doneLessons);
  const ticked = checks[lesson.id] ?? [];
  const left = lesson.finish ? remaining(lesson, done, checks, canRun) : null;
  return (
    <>
      <p className="checks-intro">
        {/* 바뀐 글을 읽기 도구가 읽도록, 칸은 늘 두고 글만 바꿔요. */}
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
