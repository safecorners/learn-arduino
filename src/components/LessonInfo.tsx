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
  /** 이 브라우저에서 스케치를 실행할 수 있는지. 실행할 수 없으면 확인만으로 끝나요. */
  canRun: boolean;
}

/**
 * 수업 제목과 설명. "개요 | 확인" 탭으로 나눠 보여 줘요. 배선은 3D 화면의 이름표가 보여 줘요.
 * 넓은 배치에서는 패널의 위 구역이고, 길면 여기만 스크롤해요. 키보드로는 탭에 초점을 두고 ↓, PageDown, End로 내려요.
 */
export function LessonInfo({ lesson, kicker, heading, canRun }: LessonInfoProps) {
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

  const tabs: { id: TabId; label: string; content: ReactNode }[] = [
    { id: 'overview', label: '개요', content: overview },
    {
      id: 'checks',
      label: `확인 ${checkedCount(lesson, checks)}/${lesson.checks.length}`,
      content: <Checklist lesson={lesson} canRun={canRun} />,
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
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={t.id !== tab}>
          {t.content}
        </div>
      ))}
    </section>
  );
}
