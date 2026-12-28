'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { resolveView, viewsOf, wiringOf } from '@/circuit/views';
import { lessons, locate, unitLabel } from '@/lessons';
import type { Lesson } from '@/lessons/types';
import { labelsOf } from '@/lib/labels';
import { layoutOf, type Fold } from '@/lib/layout';
import { doneLessons, flowOf, savedChecks, savedFlow, savedLabels, savedLayout, savedView, usePersistent } from '@/lib/persist';
import { progressOf } from '@/lib/progress';
import { lessonHref } from '@/lib/routes';
import { onShortcut, steerOf, type SteerAxis } from '@/lib/shortcuts';
import { createStore } from '@/lib/store';
import type { Stage } from '@/scene/stage';
import { LessonNav } from './LessonNav';
import { NO_PINS, PinReadout, type PinStates } from './PinReadout';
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

interface StepProps {
  id: string;
  to: Lesson | undefined;
  label: string;
  arrow: string;
  lead?: boolean;
  shortcut: string;
}

function Step({ id, to, label, arrow, lead = false, shortcut }: StepProps) {
  const pressed = useRef(false);
  const end = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const lost = !document.activeElement || document.activeElement === document.body;
    if (!to && pressed.current && lost) end.current?.focus({ preventScroll: true });
    pressed.current = false;
  }, [to]);
  const mark = <span aria-hidden="true">{arrow}</span>;
  const text = (
    <>
      {lead ? mark : null}
      <span className="label">{label}</span>
      {lead ? null : mark}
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
        pressed.current = e.detail === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
      }}
    >
      {text}
    </Link>
  ) : (
    <span id={id} ref={end} role="link" aria-disabled="true" aria-label={`${label} 수업`} tabIndex={-1}>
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
  const [overlay, setOverlay] = useState<HTMLDivElement | null>(null);
  const [tools, setTools] = useState<HTMLSpanElement | null>(null);
  const [pins] = useState(() => createStore<PinStates>(NO_PINS));
  const done = usePersistent(doneLessons);
  const checks = usePersistent(savedChecks);
  const canRun = !stageFailed;
  const progress = progressOf(lessons, done, checks, canRun);
  const { unit, number } = locate(lesson);
  const kicker = unitLabel(unit);
  const heading = `${number}. ${lesson.title}`;

  const views = viewsOf(lesson);
  const view = resolveView(lesson, usePersistent(savedView));
  const hasWires = Boolean(wiringOf(lesson, view)?.wires.length);
  const labels = labelsOf(usePersistent(savedLabels), hasWires);
  const flow = flowOf(usePersistent(savedFlow));

  const layout = layoutOf(usePersistent(savedLayout));
  const toggle = (part: Fold) => savedLayout.set({ ...layout, [part]: !layout[part] });

  const markDone = useCallback((lessonId: string) => {
    const list = doneLessons.get();
    if (!list.includes(lessonId)) doneLessons.set([...list, lessonId]);
  }, []);

  const releaseKeys = useRef<() => void>(() => {});
  useEffect(() => {
    if (!stage) return;
    const held = new Map<string, { axis: SteerAxis; sign: number }>();
    const apply = () => stage.steer(steerOf(held.values()));
    const release = () => {
      if (!held.size) return;
      held.clear();
      apply();
    };
    const stops = [
      onShortcut('steer', (shortcut, e) => {
        if (e.repeat) return;
        held.set(e.code || e.key, shortcut);
        apply();
      }),
      onShortcut('reset', (_, e) => {
        if (!e.repeat) stage.resetView(true);
      }),
    ];
    releaseKeys.current = release;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey) release();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (held.delete(e.code || e.key)) apply();
    };
    const onHidden = () => {
      if (document.hidden) release();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      for (const stop of stops) stop();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', onHidden);
      releaseKeys.current = () => {};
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
  const bound = useRef<{ from: number; to: number } | null>(null);
  useEffect(() => {
    const going = bound.current;
    if (going && !(Math.min(going.from, going.to) < index && index < Math.max(going.from, going.to))) bound.current = null;
  }, [index]);
  useEffect(() => {
    const forget = () => {
      bound.current = null;
    };
    document.addEventListener('click', forget, true);
    window.addEventListener('popstate', forget);
    return () => {
      document.removeEventListener('click', forget, true);
      window.removeEventListener('popstate', forget);
    };
  }, []);
  useEffect(
    () =>
      onShortcut('lesson', (shortcut, e) => {
        if (e.repeat) return;
        const from = bound.current?.to ?? index;
        const to = lessons[from + shortcut.step];
        if (!to) return;
        bound.current = { from: bound.current?.from ?? index, to: from + shortcut.step };
        releaseKeys.current();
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
          <Step id="prev-lesson" to={lessons[index - 1]} label="이전" arrow="←" lead shortcut="[" />
          <p className="where" id="lesson-where">
            <b>{kicker}</b>
            <span>{heading}</span>
          </p>
          <Step id="next-lesson" to={lessons[index + 1]} label="다음" arrow="→" shortcut="]" />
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

      <LessonNav current={lesson} done={done} checks={checks} canRun={canRun} collapsed={!layout.nav} />

      <main className="stage">
        <StageCanvas onReady={setStage} onFailed={failStage} />
        <div className="stage-overlay" ref={setOverlay} />
        <div className="stage-toolbar" role="toolbar" aria-label="3D 화면">
          {view && views.length > 1 ? (
            <ViewToggle lesson={lesson} views={views} view={view} onChange={(next) => savedView.set(next)} />
          ) : null}
          {stage ? <LabelsToggle mode={labels} hasWires={hasWires} onChange={(next) => savedLabels.set(next)} /> : null}
          {stage && hasWires ? <FlowToggle on={flow} onChange={(next) => savedFlow.set(next)} /> : null}
          <span className="toolbar-slot" ref={setTools} />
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
        kicker={kicker}
        heading={heading}
        view={view}
        stage={stage}
        stageFailed={stageFailed}
        overlay={overlay}
        tools={tools}
        labels={labels}
        flow={flow}
        pins={pins}
        open={layout.panel}
        onStarted={markDone}
      />
      {children}
    </div>
  );
}
