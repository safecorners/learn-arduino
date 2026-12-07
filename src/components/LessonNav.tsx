'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { lessons } from '@/lessons';
import type { Lesson } from '@/lessons/types';

const href = (lesson: Lesson) => `/lessons/${lesson.id}`;

interface LessonNavProps {
  current: Lesson;
  /** 한 번이라도 실행해 본 수업의 id */
  done: readonly string[];
}

/** 왼쪽의 수업 목록과 이전/다음 이동 */
export function LessonNav({ current, done }: LessonNavProps) {
  const list = useRef<HTMLOListElement>(null);
  const index = lessons.indexOf(current);
  const sibling = (delta: number) => lessons[(index + delta + lessons.length) % lessons.length];

  // 좁은 화면에서는 목록을 옆으로 밀어 보니까, 지금 수업이 보이는 곳까지 옮겨요.
  useEffect(() => {
    const el = list.current;
    const item = el?.querySelector<HTMLElement>('[aria-current="page"]')?.parentElement;
    if (!el || !item || el.scrollWidth <= el.clientWidth) return;
    el.scrollLeft = item.offsetLeft - el.offsetLeft - (el.clientWidth - item.offsetWidth) / 2;
  }, [current]);

  return (
    <nav className="lessons" aria-label="수업 목록">
      <h2>수업</h2>
      <ol id="lesson-list" ref={list}>
        {lessons.map((lesson, i) => {
          const isDone = done.includes(lesson.id);
          return (
            <li key={lesson.id}>
              {/* scroll={false}: 좁은 화면에서 수업을 바꿔도 보던 위치를 그대로 둬요. */}
              <Link
                href={href(lesson)}
                scroll={false}
                aria-current={lesson === current ? 'page' : undefined}
                className={isDone ? 'is-done' : undefined}
              >
                <span className="num">{isDone ? '✓' : i + 1}</span>
                {lesson.title}
              </Link>
            </li>
          );
        })}
      </ol>
      <div className="lesson-nav">
        <Link id="prev-lesson" href={href(sibling(-1))} scroll={false}>
          ← 이전
        </Link>
        <Link id="next-lesson" href={href(sibling(1))} scroll={false}>
          다음 →
        </Link>
      </div>
      <p className="credit">
        보드 배치:{' '}
        <a href="https://docs.arduino.cc/hardware/uno-rev3/" target="_blank" rel="noopener">
          Arduino UNO R3 설계 파일
        </a>{' '}
        (
        <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ko" target="_blank" rel="noopener">
          CC BY-SA 4.0
        </a>
        )을 바탕으로 단순화했어요. Arduino는 Arduino SA의 상표이며, 이 앱은 Arduino와 관련이 없어요.
      </p>
    </nav>
  );
}
