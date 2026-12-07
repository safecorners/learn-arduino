'use client';

import type { Lesson } from '@/lessons/types';
import { savedChecks, usePersistent } from '@/lib/persist';
import { toggleCheck } from '@/lib/progress';

/** 수업에서 직접 해 보고 표시하는 확인 항목. 체크는 브라우저에 남아요. */
export function Checklist({ lesson }: { lesson: Lesson }) {
  const ticked = usePersistent(savedChecks)[lesson.id] ?? [];
  return (
    <>
      <p className="checks-intro">직접 해 본 것에 체크해요.</p>
      <ul className="checks" id="lesson-checks">
        {(lesson.checks ?? []).map((check) => (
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
