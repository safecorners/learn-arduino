'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import type { Lesson, WireInfo } from '@/lessons/types';
import { InlineText } from './InlineText';
import { WiringPanel } from './WiringPanel';

const TABS = [
  { id: 'overview', label: '개요' },
  { id: 'wiring', label: '배선 · 핀 배치' },
] as const;
type TabId = (typeof TABS)[number]['id'];

interface LessonInfoProps {
  lesson: Lesson;
  /** 수업 번호 (1부터) */
  number: number;
  onPoint(wire: WireInfo | null): void;
}

/** 수업 제목과 설명. 회로가 있는 수업은 "개요 | 배선 · 핀 배치" 탭으로 나눠 보여 줘요. */
export function LessonInfo({ lesson, number, onPoint }: LessonInfoProps) {
  const [tab, setTab] = useState<TabId>('overview');
  const buttons = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});
  const { wiring } = lesson;

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = TABS.findIndex((t) => t.id === tab);
    const next = TABS[(i + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length].id;
    setTab(next);
    buttons.current[next]?.focus();
    e.preventDefault();
  }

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

  return (
    <section className="lesson-info" aria-labelledby="lesson-title">
      <h2 id="lesson-title">{`${number}. ${lesson.title}`}</h2>
      {wiring ? (
        <>
          <div className="tabs" role="tablist" aria-label="수업 정보" id="info-tabs" onKeyDown={onKeyDown}>
            {TABS.map((t) => (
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
          <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" hidden={tab !== 'overview'}>
            {overview}
          </div>
          <div role="tabpanel" id="panel-wiring" aria-labelledby="tab-wiring" hidden={tab !== 'wiring'}>
            {/* 탭을 떠나면 고른 전선과 3D 화면의 핀 표시도 함께 사라져요. */}
            {tab === 'wiring' ? <WiringPanel wiring={wiring} onPoint={onPoint} /> : null}
          </div>
        </>
      ) : (
        // 회로가 없는 수업(보드만 쓰는 수업)은 탭 없이 설명만 보여 줘요.
        overview
      )}
    </section>
  );
}
