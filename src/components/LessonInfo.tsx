'use client';

import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Lesson } from '@/lessons/types';
import { savedChecks, usePersistent } from '@/lib/persist';
import { checkedCount } from '@/lib/progress';
import { Checklist } from './Checklist';
import { InlineText } from './InlineText';

type TabId = 'overview' | 'checks';

interface LessonInfoProps {
  lesson: Lesson;
  /** 제목 위의 작은 글: 묶음과 순서 (예: "1일차 · 2/3") */
  kicker: string;
  /** 번호를 붙인 수업 제목 */
  heading: string;
}

/** 수업 제목과 설명. 확인 항목이 있으면 "개요 | 확인" 탭으로 나눠 보여 줘요. 배선은 3D 화면의 이름표가 보여 줘요. */
export function LessonInfo({ lesson, kicker, heading }: LessonInfoProps) {
  const [picked, setPicked] = useState<TabId>('overview');
  const buttons = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});
  const checks = usePersistent(savedChecks);
  const total = lesson.checks?.length ?? 0;

  const overview = (
    <>
      <p id="lesson-summary">{lesson.summary}</p>
      <ul id="lesson-tips" className="tips">
        {lesson.tips.map((tip) => (
          <li key={tip}>
            <InlineText text={tip} />
          </li>
        ))}
      </ul>
    </>
  );

  const tabs: { id: TabId; label: string; content: ReactNode }[] = [{ id: 'overview', label: '개요', content: overview }];
  if (total) tabs.push({ id: 'checks', label: `확인 ${checkedCount(lesson, checks)}/${total}`, content: <Checklist lesson={lesson} /> });
  const tab = tabs.some((t) => t.id === picked) ? picked : 'overview';

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = tabs.findIndex((t) => t.id === tab);
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length].id;
    setPicked(next);
    buttons.current[next]?.focus();
    e.preventDefault();
  }

  return (
    <section className="lesson-info" aria-labelledby="lesson-title">
      <p className="kicker" id="lesson-kicker">
        <span>{kicker}</span>
        {lesson.tag ? <span className="tag">{lesson.tag}</span> : null}
        {lesson.optional ? <span className="tag is-optional">선택</span> : null}
      </p>
      <h2 id="lesson-title">{heading}</h2>
      {tabs.length > 1 ? (
        <>
          <div className="tabs" role="tablist" aria-label="수업 정보" id="info-tabs" onKeyDown={onKeyDown}>
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-controls={`panel-${t.id}`}
                aria-selected={t.id === tab}
                tabIndex={t.id === tab ? 0 : -1}
                ref={(el) => {
                  buttons.current[t.id] = el;
                }}
                onClick={() => setPicked(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          {tabs.map((t) => (
            <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={t.id !== tab}>
              {t.content}
            </div>
          ))}
        </>
      ) : (
        // 확인 항목이 없는 수업은 탭 없이 설명만 보여 줘요.
        overview
      )}
    </section>
  );
}
