'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { locate, unitLabel, units } from '@/lessons';
import type { Lesson } from '@/lessons/types';
import { isComplete, type CheckState } from '@/lib/progress';
import { lessonHref } from '@/lib/routes';

/** 넘치는 목록에서 item이 보이는 곳까지 옮겨요. 페이지 전체는 움직이지 않아요. */
function reveal(box: HTMLElement, item: HTMLElement): void {
  const outer = box.getBoundingClientRect();
  const inner = item.getBoundingClientRect();
  if (box.scrollWidth > box.clientWidth) box.scrollLeft += inner.left - outer.left - (outer.width - inner.width) / 2;
  if (box.scrollHeight > box.clientHeight && (inner.top < outer.top || inner.bottom > outer.bottom)) {
    box.scrollTop += inner.top - outer.top - (outer.height - inner.height) / 2;
  }
}

interface LessonNavProps {
  current: Lesson;
  /** 한 번이라도 실행해 본 수업의 id */
  done: readonly string[];
  /** 수업마다 체크해 둔 확인 항목 */
  checks: CheckState;
  /** 이 브라우저에서 스케치를 실행할 수 있는지. 3D 화면을 열지 못하면 실행할 수 없어요. */
  canRun: boolean;
  /** 접혀 있으면 지금 묶음의 수업 번호만 남은 레일이 돼요. */
  collapsed: boolean;
}

/** 왼쪽의 수업 목록: 일차별 묶음을 하나씩 펴서 봐요. 접으면 지금 묶음의 수업 번호만 남아요. */
export function LessonNav({ current, done, checks, canRun, collapsed }: LessonNavProps) {
  const nav = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const currentUnit = locate(current).unit;
  const here = currentUnit.id;
  // 펴 둔 묶음. 다른 묶음의 수업으로 옮겨 가면 그 묶음을 펴요.
  const [open, setOpen] = useState<string | null>(here);
  const [seen, setSeen] = useState(here);
  if (seen !== here) {
    setSeen(here);
    setOpen(here);
  }

  // 지금 수업이 목록에서 보이게 해요 (넓은 화면은 위아래로, 좁은 화면은 옆으로 넘쳐요).
  // 접혀 있을 때는 목록이 보이지 않으니, 다시 펼 때 맞춰요.
  useEffect(() => {
    if (collapsed) return;
    const item = list.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!item || !list.current || !nav.current) return;
    reveal(list.current, item);
    reveal(nav.current, item);
  }, [current, collapsed]);

  return (
    <nav className={collapsed ? 'lessons is-collapsed' : 'lessons'} aria-label="수업 목록" ref={nav}>
      <h2 hidden={collapsed}>수업</h2>
      {collapsed ? (
        <>
          <p className="rail-unit">{unitLabel(currentUnit)}</p>
          <ol className="rail" id="lesson-rail">
            {currentUnit.lessons.map((lesson, i) => {
              const isDone = isComplete(lesson, done, checks, canRun);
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
          const isOpen = unit.id === open;
          // 머리글의 수는 이 묶음의 수업 가운데 끝낸 수예요.
          const finished = unit.lessons.filter((lesson) => isComplete(lesson, done, checks, canRun)).length;
          return (
            <section key={unit.id} className="unit" data-unit={unit.id}>
              <h3>
                <button
                  type="button"
                  className="unit-head"
                  aria-expanded={isOpen}
                  aria-controls={`unit-${unit.id}`}
                  onClick={() => setOpen(isOpen ? null : unit.id)}
                >
                  <span className="unit-name">{unitLabel(unit)}</span>
                  {unit.day ? <span className="unit-title">{unit.title}</span> : null}
                  <span className="unit-count" aria-label={`${unit.lessons.length}개 가운데 ${finished}개 끝냄`}>
                    {`${finished}/${unit.lessons.length}`}
                  </span>
                </button>
              </h3>
              <ol id={`unit-${unit.id}`} hidden={!isOpen}>
                {unit.lessons.map((lesson, i) => {
                  const isDone = isComplete(lesson, done, checks, canRun);
                  return (
                    <li key={lesson.id}>
                      {/* scroll={false}: 좁은 화면에서 수업을 바꿔도 보던 위치를 그대로 둬요. */}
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
