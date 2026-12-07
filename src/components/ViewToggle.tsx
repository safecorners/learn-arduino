'use client';

import type { CircuitView } from '@/circuit/types';
import { viewLabel } from '@/circuit/views';
import type { Lesson } from '@/lessons/types';

interface ViewToggleProps {
  lesson: Lesson;
  views: readonly CircuitView[];
  view: CircuitView;
  onChange(view: CircuitView): void;
}

/** 같은 회로를 모듈로 볼지 브레드보드로 볼지 고르는 단추 */
export function ViewToggle({ lesson, views, view, onChange }: ViewToggleProps) {
  return (
    <div className="view-toggle" role="radiogroup" aria-label="회로 보기" id="view-toggle">
      {views.map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={option === view}
          data-view={option}
          onClick={() => onChange(option)}
        >
          {viewLabel(lesson, option)}
        </button>
      ))}
    </div>
  );
}
