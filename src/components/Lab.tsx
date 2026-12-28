'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { resolveView, viewsOf, wiringOf } from '@/circuit/views';
import { lessons, locate, unitLabel } from '@/lessons';
import type { Lesson } from '@/lessons/types';
import { labelsOf } from '@/lib/labels';
import { layoutOf, type Fold } from '@/lib/layout';
import { flowOf, savedChecks, savedFlow, savedLabels, savedLayout, savedStartedLessons, savedView, usePersistent } from '@/lib/persist';
import { progressOf } from '@/lib/progress';
import { lessonHref } from '@/lib/routes';
import { onShortcut, steerOf, type SteerAxis } from '@/lib/shortcuts';
import { createStore } from '@/lib/store';
import type { Stage } from '@/scene/stage';
import { LessonNav } from './LessonNav';
import { NO_PINS, PinReadout, type PinLevels } from './PinReadout';
import { StageCanvas } from './StageCanvas';
import { FlowToggle } from './stage/FlowToggle';
import { LabelsToggle } from './stage/LabelsToggle';
import { ViewToggle } from './ViewToggle';
import { Workbench } from './Workbench';

function keyHint(hasWires: boolean): string {
  return [
    '이동: W A S D, 방향키',
    '회전: Q, E',
    '확대와 축소: +, −',
    '처음 시점: R, Home',
    ...(hasWires ? ['전류 흐름 켜기와 끄기: F'] : []),
    '페이지가 위아래로 스크롤되는 좁은 화면에서는 방향키와 Home이 페이지를 움직여요.',
  ].join('\n');
}

interface LessonStepLinkProps {
  id: string;
  to: Lesson | undefined;
  label: string;
  arrow: string;
  arrowFirst?: boolean;
  shortcut: string;
}

function LessonStepLink({ id, to, label, arrow, arrowFirst = false, shortcut }: LessonStepLinkProps) {
  const pressedByKeyboard = useRef(false);
  const disabledLink = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const focusLost = !document.activeElement || document.activeElement === document.body;
    if (!to && pressedByKeyboard.current && focusLost) disabledLink.current?.focus({ preventScroll: true });
    pressedByKeyboard.current = false;
  }, [to]);
  const mark = <span aria-hidden="true">{arrow}</span>;
  const text = (
    <>
      {arrowFirst ? mark : null}
      <span className="label">{label}</span>
      {arrowFirst ? null : mark}
    </>
  );
  return to ? (
    <Link
      id={id}
      href={lessonHref(to)}
      scroll={false}
      aria-label={`${label} 수업: ${to.title}`}
      aria-keyshortcuts={shortcut}
      title={`${to.title} · ${shortcut} 키`}
      onClick={(e) => {
        pressedByKeyboard.current = e.detail === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
      }}
    >
      {text}
    </Link>
  ) : (
    <span id={id} ref={disabledLink} role="link" aria-disabled="true" aria-label={`${label} 수업`} tabIndex={-1}>
      {text}
    </span>
  );
}

export function Lab({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id?: string }>();
  const index = Math.max(0, lessons.findIndex((lesson) => lesson.id === id));
  const lesson = lessons[index];

  const [stage, setStage] = useState<Stage | null>(null);
  const [stageFailed, setStageFailed] = useState(false);
  const failStage = useCallback(() => setStageFailed(true), []);
  const [overlayHost, setOverlayHost] = useState<HTMLDivElement | null>(null);
  const [toolbarSlot, setToolbarSlot] = useState<HTMLSpanElement | null>(null);
  const [pins] = useState(() => createStore<PinLevels>(NO_PINS));
  const startedLessonIds = usePersistent(savedStartedLessons);
  const checks = usePersistent(savedChecks);
  const canRun = !stageFailed;
  const progress = progressOf(lessons, startedLessonIds, checks, canRun);
  const { unit, number } = locate(lesson);
  const unitName = unitLabel(unit);
  const numberedTitle = `${number}. ${lesson.title}`;

  const views = viewsOf(lesson);
  const view = resolveView(lesson, usePersistent(savedView));
  const hasWires = Boolean(wiringOf(lesson, view)?.wires.length);
  const labelMode = labelsOf(usePersistent(savedLabels), hasWires);
  const flowShown = flowOf(usePersistent(savedFlow));

  const layout = layoutOf(usePersistent(savedLayout));
  const toggle = (part: Fold) => savedLayout.set({ ...layout, [part]: !layout[part] });

  const markStarted = useCallback((lessonId: string) => {
    const list = savedStartedLessons.get();
    if (!list.includes(lessonId)) savedStartedLessons.set([...list, lessonId]);
  }, []);

  const releaseSteerKeys = useRef<() => void>(() => {});
  useEffect(() => {
    if (!stage) return;
    const heldSteerKeys = new Map<string, { axis: SteerAxis; sign: number }>();
    const apply = () => stage.steer(steerOf(heldSteerKeys.values()));
    const releaseAll = () => {
      if (!heldSteerKeys.size) return;
      heldSteerKeys.clear();
      apply();
    };
    const stops = [
      onShortcut('steer', (shortcut, e) => {
        if (e.repeat) return;
        heldSteerKeys.set(e.code || e.key, shortcut);
        apply();
      }),
      onShortcut('reset', (_, e) => {
        if (!e.repeat) stage.resetView(true);
      }),
    ];
    releaseSteerKeys.current = releaseAll;
    const onKeyDown = (e: KeyboardEvent) => {
      const noKeyupWhileMetaIsDown = e.metaKey;
      if (noKeyupWhileMetaIsDown) releaseAll();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (heldSteerKeys.delete(e.code || e.key)) apply();
    };
    const onHidden = () => {
      if (document.hidden) releaseAll();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      for (const stop of stops) stop();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onHidden);
      releaseSteerKeys.current = () => {};
      stage.steer(null);
    };
  }, [stage]);

  useEffect(() => {
    if (!stage || !hasWires) return;
    return onShortcut('flow', (_, e) => {
      if (!e.repeat) savedFlow.set(!flowOf(savedFlow.get()));
    });
  }, [stage, hasWires]);

  const router = useRouter();
  const pendingKeyMove = useRef<{ from: number; to: number } | null>(null);
  useEffect(() => {
    const move = pendingKeyMove.current;
    if (move && !(Math.min(move.from, move.to) < index && index < Math.max(move.from, move.to))) pendingKeyMove.current = null;
  }, [index]);
  useEffect(() => {
    const forgetKeyMove = () => {
      pendingKeyMove.current = null;
    };
    document.addEventListener('click', forgetKeyMove, true);
    window.addEventListener('popstate', forgetKeyMove);
    return () => {
      document.removeEventListener('click', forgetKeyMove, true);
      window.removeEventListener('popstate', forgetKeyMove);
    };
  }, []);
  useEffect(
    () =>
      onShortcut('lesson', (shortcut, e) => {
        if (e.repeat) return;
        const from = pendingKeyMove.current?.to ?? index;
        const to = lessons[from + shortcut.step];
        if (!to) return;
        pendingKeyMove.current = { from: pendingKeyMove.current?.from ?? index, to: from + shortcut.step };
        releaseSteerKeys.current();
        router.push(lessonHref(to), { scroll: false });
      }),
    [index, router],
  );

  const navLabel = layout.nav ? '수업 목록 접기' : '수업 목록 펴기';
  const panelLabel = layout.panel ? '수업 패널 접기' : '수업 패널 펴기';
  return (
    <div className="app" data-nav={layout.nav ? 'open' : 'closed'} data-panel={layout.panel ? 'open' : 'closed'}>
      <header className="topbar">
        <div className="brand">
          <button
            type="button"
            className="icon-button"
            id="toggle-nav"
            aria-expanded={layout.nav}
            aria-controls="lesson-list"
            aria-label={navLabel}
            title={navLabel}
            onClick={() => toggle('nav')}
          >
            <span aria-hidden="true">☰</span>
          </button>
          <span className="brand-mark" aria-hidden="true">
            ◎
          </span>
          <h1>아두이노 랩</h1>
        </div>
        <nav className="lesson-switch" aria-label="수업 이동">
          <LessonStepLink id="prev-lesson" to={lessons[index - 1]} label="이전" arrow="←" arrowFirst shortcut="[" />
          <p className="where" id="lesson-where">
            <b>{unitName}</b>
            <span>{numberedTitle}</span>
          </p>
          <LessonStepLink id="next-lesson" to={lessons[index + 1]} label="다음" arrow="→" shortcut="]" />
        </nav>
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

      <LessonNav current={lesson} startedLessonIds={startedLessonIds} checks={checks} canRun={canRun} collapsed={!layout.nav} />

      <main className="stage">
        <StageCanvas onReady={setStage} onFailed={failStage} />
        <div className="stage-overlay" ref={setOverlayHost} />
        <div className="stage-toolbar" role="toolbar" aria-label="3D 화면">
          {view && views.length > 1 ? (
            <ViewToggle lesson={lesson} views={views} view={view} onChange={(next) => savedView.set(next)} />
          ) : null}
          {stage ? <LabelsToggle mode={labelMode} hasWires={hasWires} onChange={(next) => savedLabels.set(next)} /> : null}
          {stage && hasWires ? <FlowToggle on={flowShown} onChange={(next) => savedFlow.set(next)} /> : null}
          <span className="toolbar-slot" ref={setToolbarSlot} />
          <span className="hint" id="stage-hint" title={keyHint(hasWires)}>
            드래그 회전 · 스크롤 확대 · 키보드
          </span>
          <button
            type="button"
            id="reset-view"
            title="화면 초기화 (R · Home)"
            aria-keyshortcuts="R Home"
            onClick={() => stage?.resetView(true)}
          >
            화면 초기화
          </button>
        </div>
        <PinReadout pins={pins} />
        <button
          type="button"
          className="panel-toggle"
          id="toggle-panel"
          aria-expanded={layout.panel}
          aria-controls="panel"
          aria-label={panelLabel}
          title={panelLabel}
          onClick={() => toggle('panel')}
        >
          <span aria-hidden="true">{layout.panel ? '›' : '‹'}</span>
        </button>
      </main>

      <Workbench
        key={lesson.id}
        lesson={lesson}
        unitName={unitName}
        numberedTitle={numberedTitle}
        view={view}
        stage={stage}
        stageFailed={stageFailed}
        overlayHost={overlayHost}
        toolbarSlot={toolbarSlot}
        labelMode={labelMode}
        flowShown={flowShown}
        pins={pins}
        panelOpen={layout.panel}
        onStarted={markStarted}
      />
      {children}
    </div>
  );
}
