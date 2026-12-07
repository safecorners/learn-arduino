'use client';

import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { resolveView, viewsOf } from '@/circuit/views';
import { lessons, locate, unitLabel } from '@/lessons';
import { doneLessons, savedChecks, savedView, usePersistent } from '@/lib/persist';
import { progressOf } from '@/lib/progress';
import { createStore } from '@/lib/store';
import type { Stage } from '@/scene/stage';
import { LessonNav } from './LessonNav';
import { NO_PINS, PinReadout, type PinStates } from './PinReadout';
import { StageCanvas } from './StageCanvas';
import { ViewToggle } from './ViewToggle';
import { Workbench } from './Workbench';

/**
 * 앱 화면 전체예요: 위쪽 바, 수업 목록, 3D 화면, 수업 패널.
 * 수업 레이아웃에 놓여 있어서 수업을 옮겨도 다시 만들어지지 않아요.
 * 그래서 3D 장면(Stage)은 한 번만 만들고, 주소의 수업 id가 바뀌면 수업 패널(Workbench)만 새로 만들어요.
 */
export function Lab({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id?: string }>();
  const index = Math.max(0, lessons.findIndex((lesson) => lesson.id === id));
  const lesson = lessons[index];

  const [stage, setStage] = useState<Stage | null>(null);
  const [pins] = useState(() => createStore<PinStates>(NO_PINS));
  const done = usePersistent(doneLessons);
  const checks = usePersistent(savedChecks);
  // 진도는 선택 활동을 뺀 수업으로 세요.
  const progress = progressOf(lessons, done, checks);
  const { unit, number } = locate(lesson);

  // 회로 보기(모듈, 브레드보드): 고른 보기를 이 수업이 지원하지 않으면 수업의 기본 보기를 써요.
  const views = viewsOf(lesson);
  const view = resolveView(lesson, usePersistent(savedView));

  const markDone = useCallback((lessonId: string) => {
    const list = doneLessons.get();
    if (!list.includes(lessonId)) doneLessons.set([...list, lessonId]);
  }, []);

  // R 키: 3D 화면을 처음 시점으로 되돌려요.
  useEffect(() => {
    if (!stage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement) return;
      if (e.key === 'r' || e.key === 'R') stage.resetView();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage]);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            ◎
          </span>
          <h1>아두이노 랩</h1>
        </div>
        <div className="progress" role="region" aria-label="진도">
          <div
            className="progress-bar"
            id="progress-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.done}
          >
            <div className="progress-fill" id="progress-fill" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
          </div>
          <span id="progress-text">{`${progress.done}/${progress.total}`}</span>
        </div>
      </header>

      <LessonNav current={lesson} done={done} checks={checks} />

      <main className="stage">
        <StageCanvas onReady={setStage} />
        <div className="stage-toolbar" role="toolbar" aria-label="3D 화면">
          {view && views.length > 1 ? (
            <ViewToggle lesson={lesson} views={views} view={view} onChange={(next) => savedView.set(next)} />
          ) : null}
          <span className="hint">드래그 회전 · 오른쪽 드래그 이동 · 스크롤 확대</span>
          <button type="button" id="reset-view" title="화면 초기화 (R)" onClick={() => stage?.resetView()}>
            화면 초기화
          </button>
        </div>
        <PinReadout pins={pins} />
      </main>

      <Workbench
        key={lesson.id}
        lesson={lesson}
        kicker={`${unitLabel(unit)} · ${number}/${unit.lessons.length}`}
        view={view}
        stage={stage}
        pins={pins}
        onStarted={markDone}
      />
      {children}
    </div>
  );
}
