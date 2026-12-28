'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { locate, unitLabel, units } from '@/lessons';
import type { Lesson } from '@/lessons/types';
import { isComplete, type CheckState } from '@/lib/progress';
import { lessonHref } from '@/lib/routes';

function revealWithin(box: HTMLElement, item: HTMLElement): void {
  const outer = box.getBoundingClientRect();
  const inner = item.getBoundingClientRect();
  if (box.scrollWidth > box.clientWidth) box.scrollLeft += inner.left - outer.left - (outer.width - inner.width) / 2;
  if (box.scrollHeight > box.clientHeight && (inner.top < outer.top || inner.bottom > outer.bottom)) {
    box.scrollTop += inner.top - outer.top - (outer.height - inner.height) / 2;
  }
}

interface LessonNavProps {
  current: Lesson;
  startedLessonIds: readonly string[];
  checks: CheckState;
  canRun: boolean;
  collapsed: boolean;
}

export function LessonNav({ current, startedLessonIds, checks, canRun, collapsed }: LessonNavProps) {
  const nav = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const currentUnit = locate(current).unit;
  const currentUnitId = currentUnit.id;
  const [openUnitId, setOpenUnitId] = useState<string | null>(currentUnitId);
  const [previousUnitId, setPreviousUnitId] = useState(currentUnitId);
  if (previousUnitId !== currentUnitId) {
    setPreviousUnitId(currentUnitId);
    setOpenUnitId(currentUnitId);
  }

  useEffect(() => {
    if (collapsed) return;
    const item = list.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!item || !list.current || !nav.current) return;
    revealWithin(list.current, item);
    revealWithin(nav.current, item);
  }, [current, collapsed]);

  return (
    <nav className={collapsed ? 'lessons is-collapsed' : 'lessons'} aria-label="수업 목록" ref={nav}>
      <h2 hidden={collapsed}>수업</h2>
      {collapsed ? (
        <>
          <p className="rail-unit">{unitLabel(currentUnit)}</p>
          <ol className="rail" id="lesson-rail">
            {currentUnit.lessons.map((lesson, i) => {
              const isDone = isComplete(lesson, startedLessonIds, checks, canRun);
              return (
                <li key={lesson.id}>
                  <Link
                    href={lessonHref(lesson)}
                    scroll={false}
                    aria-current={lesson === current ? 'page' : undefined}
                    aria-label={`${i + 1}. ${lesson.title}`}
                    title={lesson.title}
                    className={isDone ? 'is-done' : undefined}
                  >
                    <span className="num">{isDone ? '✓' : i + 1}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </>
      ) : null}
      <div className="units" id="lesson-list" ref={list} hidden={collapsed}>
        {units.map((unit) => {
          const isOpen = unit.id === openUnitId;
          const finishedCount = unit.lessons.filter((lesson) => isComplete(lesson, startedLessonIds, checks, canRun)).length;
          return (
            <section key={unit.id} className="unit" data-unit={unit.id}>
              <h3>
                <button
                  type="button"
                  className="unit-head"
                  aria-expanded={isOpen}
                  aria-controls={`unit-${unit.id}`}
                  onClick={() => setOpenUnitId(isOpen ? null : unit.id)}
                >
                  <span className="unit-name">{unitLabel(unit)}</span>
                  {unit.day ? <span className="unit-title">{unit.title}</span> : null}
                  <span className="unit-count" aria-label={`${unit.lessons.length}개 가운데 ${finishedCount}개 끝냄`}>
                    {`${finishedCount}/${unit.lessons.length}`}
                  </span>
                </button>
              </h3>
              <ol id={`unit-${unit.id}`} hidden={!isOpen}>
                {unit.lessons.map((lesson, i) => {
                  const isDone = isComplete(lesson, startedLessonIds, checks, canRun);
                  return (
                    <li key={lesson.id}>
                      <Link
                        href={lessonHref(lesson)}
                        scroll={false}
                        aria-current={lesson === current ? 'page' : undefined}
                        className={isDone ? 'is-done' : undefined}
                      >
                        <span className="num">{isDone ? '✓' : i + 1}</span>
                        <span className="lesson-name">{lesson.title}</span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
      <p className="credit" hidden={collapsed}>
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
