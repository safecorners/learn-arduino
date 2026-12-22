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

/** 도구 막대의 안내 글에 올리면 보이는 키 목록. 점퍼선이 있는 화면에서는 전류 흐름 키도 적어요. */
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
  /** 옮겨 갈 수업. 처음과 끝에서는 없어요. */
  to: Lesson | undefined;
  label: string;
  arrow: string;
  /** 화살표를 글자 앞에 둬요 (이전). */
  lead?: boolean;
  /** 같은 일을 하는 키 ([ 또는 ]) */
  shortcut: string;
}

/**
 * 위쪽 바의 "이전"과 "다음". 더 갈 곳이 없으면 누를 수 없는 링크(href가 없는 role="link")로 남아요.
 * 키보드로 눌러 처음이나 끝에 닿으면 링크가 사라지면서 초점이 페이지 밖으로 떨어지니, 그 자리의 것이 초점을 이어받아요.
 * Tab 순서에는 넣지 않고(tabIndex -1), 마우스로는 누르지 않아요(globals.css). 마우스로 누른 것과 [ ]로 옮긴 것은 초점을 건드리지 않아요.
 */
function Step({ id, to, label, arrow, lead = false, shortcut }: StepProps) {
  /** 키보드로 눌렀는지. 키보드(Enter)와 읽기 도구로 누른 click은 detail이 0이에요. */
  const pressed = useRef(false);
  const end = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    // 그사이 사용자가 다른 곳에 초점을 뒀으면 빼앗지 않아요.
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
    // scroll={false}: 좁은 화면에서 수업을 바꿔도 보던 위치를 그대로 둬요.
    <Link
      id={id}
      href={lessonHref(to)}
      scroll={false}
      aria-label={`${label} 수업: ${to.title}`}
      aria-keyshortcuts={shortcut}
      title={`${to.title} · ${shortcut} 키`}
      onClick={(e) => {
        // 조합 키와 함께 누르면 새 탭이나 창으로 열려서 이 페이지는 그대로예요.
        pressed.current = e.detail === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
      }}
    >
      {text}
    </Link>
  ) : (
    // 좁은 화면에서는 글자(.label)가 숨어서 이름을 따로 적어요.
    <span id={id} ref={end} role="link" aria-disabled="true" aria-label={`${label} 수업`} tabIndex={-1}>
      {text}
    </span>
  );
}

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
  const [stageFailed, setStageFailed] = useState(false);
  const failStage = useCallback(() => setStageFailed(true), []);
  /** 3D 화면 위에 얹는 층. 수업(Workbench)이 부품 카드와 조작 카드를 여기에 그려요. */
  const [overlay, setOverlay] = useState<HTMLDivElement | null>(null);
  /** 도구 막대에서 수업이 단추를 놓는 자리 */
  const [tools, setTools] = useState<HTMLSpanElement | null>(null);
  const [pins] = useState(() => createStore<PinStates>(NO_PINS));
  const done = usePersistent(doneLessons);
  const checks = usePersistent(savedChecks);
  // 3D 화면을 열지 못한 브라우저에서는 스케치를 실행할 수 없어서, 확인만으로 끝나요.
  const canRun = !stageFailed;
  const progress = progressOf(lessons, done, checks, canRun);
  const { unit, number } = locate(lesson);
  // 머리글: 묶음 이름, 그리고 묶음 안의 번호를 붙인 제목 (예: "시작하기" · "1. 보드 알아보기").
  // "1/1"처럼 쓰면 진도(끝낸 수/전체 수)와 헷갈려서 번호는 제목 앞에 붙여요.
  const kicker = unitLabel(unit);
  const heading = `${number}. ${lesson.title}`;

  // 회로 보기(모듈, 브레드보드): 고른 보기를 이 수업이 지원하지 않으면 수업의 기본 보기를 써요.
  const views = viewsOf(lesson);
  const view = resolveView(lesson, usePersistent(savedView));
  // 3D 화면의 카드: 부품, 배선, 숨김. 점퍼선이 없는 화면에서는 배선을 고를 수 없어요.
  const hasWires = Boolean(wiringOf(lesson, view)?.wires.length);
  const labels = labelsOf(usePersistent(savedLabels), hasWires);
  // 점퍼선의 전류 흐름(구슬과 신호 꼬리표). 점퍼선이 있는 화면에서만 단추와 F 키가 있어요.
  const flow = flowOf(usePersistent(savedFlow));

  // 수업 목록과 수업 패널은 접을 수 있어요. 접으면 3D 화면이 그만큼 넓어져요.
  const layout = layoutOf(usePersistent(savedLayout));
  const toggle = (part: Fold) => savedLayout.set({ ...layout, [part]: !layout[part] });

  const markDone = useCallback((lessonId: string) => {
    const list = doneLessons.get();
    if (!list.includes(lessonId)) doneLessons.set([...list, lessonId]);
  }, []);

  // 3D 시점의 키: W A S D와 방향키로 옮기고, Q E로 돌리고, + −로 확대하고, R과 Home으로 처음 시점으로 돌아가요.
  // 누르고 있는 키를 모아 두고, 화면을 그릴 때마다 Stage가 그 방향으로 움직여요.
  /** 누르고 있던 시점 키를 모두 놓아요. 수업을 옮길 때 불러요. */
  const releaseKeys = useRef<() => void>(() => {});
  useEffect(() => {
    if (!stage) return;
    /** 누르고 있는 시점 키: 자판의 자리 → 움직이는 방향 */
    const held = new Map<string, { axis: SteerAxis; sign: number }>();
    const apply = () => stage.steer(steerOf(held.values()));
    const release = () => {
      if (!held.size) return;
      held.clear();
      apply();
    };
    const stops = [
      onShortcut('steer', (shortcut, e) => {
        // 되풀이되는 키는 넣지 않아요. 놓은 것으로 친 키(수업을 옮김, ⌘를 누름)가 누른 채라고 다시 살아나지 않게요.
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
      // ⌘를 누르고 있는 동안에는 다른 키를 뗀 것을 브라우저가 알려 주지 않아요. 흐르지 않게 모두 놓아요.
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
    // 키를 누른 채 다른 창으로 가면 뗀 것을 알 수 없어요.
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

  // F: 전류 흐름을 켜고 꺼요. 점퍼선이 없는 화면에서는 듣지 않아서 F가 하던 일을 그대로 해요.
  useEffect(() => {
    if (!stage || !hasWires) return;
    return onShortcut('flow', (_, e) => {
      if (!e.repeat) savedFlow.set(!flowOf(savedFlow.get()));
    });
  }, [stage, hasWires]);

  // [ 와 ]: 이전, 다음 수업으로 가요. 처음과 끝에서는 아무 일도 없어요.
  const router = useRouter();
  /**
   * 키로 옮겨 가는 중인 자리. 주소가 바뀌기 전에 잇달아 누른 키는 여기서부터 세요.
   * 그래야 ]를 세 번 누르면 세 수업 뒤로 가고, ] 다음의 [는 제자리로 돌아와요.
   */
  const bound = useRef<{ from: number; to: number } | null>(null);
  useEffect(() => {
    const going = bound.current;
    // 닿았거나, 가는 길이 아닌 곳으로 왔으면 잊어요.
    if (going && !(Math.min(going.from, going.to) < index && index < Math.max(going.from, going.to))) bound.current = null;
  }, [index]);
  useEffect(() => {
    // 그사이 다른 길로 옮기면(링크를 누름, 뒤로 · 앞으로 가기) 키로 가던 자리는 잊어요. 다음 키는 닿은 곳에서부터 세요.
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
        // 수업을 옮기면 누르던 시점 키를 놓아요. 새 수업이 처음 시점에서 열리고, 뗐다가 다시 눌러야 움직여요.
        releaseKeys.current();
        // scroll: false는 위쪽 바의 "이전", "다음"과 같아요. 좁은 화면에서 보던 위치를 그대로 둬요.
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
        {/* 지금 수업과 이전/다음: 목록과 패널을 접어도, 좁은 화면에서도 여기서 옮겨 가요. */}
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
        {/* 패널을 접어도 이 손잡이는 3D 화면에 남아 있어서 다시 펼 수 있어요. */}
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
