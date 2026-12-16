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
  /** 제목 위의 작은 글: 묶음의 이름 (예: "1일차") */
  kicker: string;
  /** 번호를 붙인 수업 제목 */
  heading: string;
}

/**
 * 수업 제목과 설명. "개요 | 확인" 탭으로 나눠 보여 줘요. 배선은 3D 화면의 이름표가 보여 줘요.
 * 넓은 배치에서는 패널의 위 구역이고, 길면 여기만 스크롤해요.
 */
export function LessonInfo({ lesson, kicker, heading }: LessonInfoProps) {
  const [tab, setTab] = useState<TabId>('overview');
  const buttons = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});
  const checks = usePersistent(savedChecks);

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

  /** textOnly: 글뿐이라 안에 초점을 받을 것이 없는지 */
  const tabs: { id: TabId; label: string; content: ReactNode; textOnly?: boolean }[] = [
    { id: 'overview', label: '개요', content: overview, textOnly: true },
    {
      id: 'checks',
      label: `확인 ${checkedCount(lesson, checks)}/${lesson.checks.length}`,
      content: <Checklist lesson={lesson} />,
    },
  ];

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = tabs.findIndex((t) => t.id === tab);
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length].id;
    setTab(next);
    buttons.current[next]?.focus();
    e.preventDefault();
  }

  return (
    <section className="lesson-info" aria-labelledby="lesson-title">
      <p className="kicker" id="lesson-kicker">
        <span>{kicker}</span>
        {lesson.tag ? <span className="tag">{lesson.tag}</span> : null}
      </p>
      <h2 id="lesson-title">{heading}</h2>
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
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {/* 글뿐인 내용은 스스로 초점을 받아요. 그래야 마우스 없이도 여기로 와서 방향키로 끝까지 내려 읽을 수 있어요. */}
      {tabs.map((t) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`panel-${t.id}`}
          aria-labelledby={`tab-${t.id}`}
          tabIndex={t.textOnly ? 0 : undefined}
          hidden={t.id !== tab}
        >
          {t.content}
        </div>
      ))}
    </section>
  );
}
