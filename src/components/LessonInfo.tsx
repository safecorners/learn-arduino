'use client';

import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Lesson, WireInfo, Wiring } from '@/lessons/types';
import { savedChecks, usePersistent } from '@/lib/persist';
import { checkedCount } from '@/lib/progress';
import { Checklist } from './Checklist';
import { InlineText } from './InlineText';
import { WiringPanel } from './WiringPanel';

type TabId = 'overview' | 'wiring' | 'checks';

interface LessonInfoProps {
  lesson: Lesson;
  /** 제목 위의 작은 글: 묶음과 순서 (예: "1일차 · 2/3") */
  kicker: string;
  /** 지금 보기의 배선. 점퍼선이 없으면 배선 탭을 보여 주지 않아요. */
  wiring: Wiring | undefined;
  onPoint(wire: WireInfo | null): void;
}

/** 수업 제목과 설명. 배선이나 확인 항목이 있으면 "개요 | 배선 · 핀 배치 | 확인" 탭으로 나눠 보여 줘요. */
export function LessonInfo({ lesson, kicker, wiring, onPoint }: LessonInfoProps) {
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
  if (wiring) tabs.push({ id: 'wiring', label: '배선 · 핀 배치', content: null });
  if (total) tabs.push({ id: 'checks', label: `확인 ${checkedCount(lesson, checks)}/${total}`, content: <Checklist lesson={lesson} /> });
  // 보기를 바꿔 배선 탭이 사라지면 개요로 돌아가요.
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
      <h2 id="lesson-title">{lesson.title}</h2>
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
              {t.id === 'wiring' ? (
                // 탭을 떠나면 고른 전선과 3D 화면의 핀 표시도 함께 사라져요.
                tab === 'wiring' && wiring ? (
                  // 보기를 바꿔 전선이 달라지면 고른 전선도 처음으로 돌아가요.
                  <WiringPanel key={wiring.wires.map((wire) => wire.pin).join()} wiring={wiring} onPoint={onPoint} />
                ) : null
              ) : (
                t.content
              )}
            </div>
          ))}
        </>
      ) : (
        // 배선도 확인 항목도 없는 수업은 탭 없이 설명만 보여 줘요.
        overview
      )}
    </section>
  );
}
