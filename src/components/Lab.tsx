'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { hasSound, hasStateDiagram, resolveView, viewsOf, wiringOf } from '@/circuit/views';
import { lessons, locate, unitLabel } from '@/lessons';
import type { Lesson } from '@/lessons/types';
import { labelsOf } from '@/lib/labels';
import { layoutOf, type Layout } from '@/lib/layout';
import { doneLessons, savedChecks, savedLabels, savedLayout, savedSound, savedView, usePersistent } from '@/lib/persist';
import { progressOf } from '@/lib/progress';
import { lessonHref } from '@/lib/routes';
import { speaker } from '@/lib/sound';
import { createStore } from '@/lib/store';
import type { Stage } from '@/scene/stage';
import { LessonNav } from './LessonNav';
import { NO_PINS, PinReadout, type PinStates } from './PinReadout';
import { StageCanvas } from './StageCanvas';
import { LabelsToggle } from './stage/LabelsToggle';
import { SoundToggle } from './stage/SoundToggle';
import { ViewToggle } from './ViewToggle';
import { Workbench } from './Workbench';

interface StepProps {
  id: string;
  /** 옮겨 갈 수업. 처음과 끝에서는 없어요. */
  to: Lesson | undefined;
  label: string;
  arrow: string;
  /** 화살표를 글자 앞에 둬요 (이전). */
  lead?: boolean;
}

/** 위쪽 바의 "이전"과 "다음". 더 갈 곳이 없으면 누를 수 없는 글자로 남아요. */
function Step({ id, to, label, arrow, lead = false }: StepProps) {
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
    <Link id={id} href={lessonHref(to)} scroll={false} aria-label={`${label} 수업: ${to.title}`} title={to.title}>
      {text}
    </Link>
  ) : (
    <span id={id} aria-disabled="true">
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
  const [pins] = useState(() => createStore<PinStates>(NO_PINS));
  const done = usePersistent(doneLessons);
  const checks = usePersistent(savedChecks);
  // 진도는 선택 활동을 뺀 수업으로 세요.
  const progress = progressOf(lessons, done, checks);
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

  // 수업 목록과 수업 패널은 접을 수 있어요. 접으면 3D 화면이 그만큼 넓어져요.
  const layout = layoutOf(usePersistent(savedLayout));
  const toggle = (part: keyof Layout) => savedLayout.set({ ...layout, [part]: !layout[part] });

  // 소리(능동부저): 끈 선택은 모든 수업에 남아요.
  const sound = usePersistent(savedSound);
  useEffect(() => speaker.setMuted(!sound), [sound]);

  const markDone = useCallback((lessonId: string) => {
    const list = doneLessons.get();
    if (!list.includes(lessonId)) doneLessons.set([...list, lessonId]);
  }, []);

  // R 키: 3D 화면을 처음 시점으로 되돌려요.
  useEffect(() => {
    if (!stage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // 글을 쓰는 곳과 단축키 조합(새로 고침 ⌘R 등)은 건드리지 않아요. 도구 막대 단추를 누른 뒤에도 R은 들어요.
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || (t instanceof HTMLElement && t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'r' || e.key === 'R') stage.resetView(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage]);

  const navLabel = layout.nav ? '수업 목록 접기' : '수업 목록 펴기';
  const panelLabel = layout.panel ? '수업 패널 접기' : '수업 패널 펴기';
  return (
    <div
      className="app"
      data-nav={layout.nav ? 'open' : 'closed'}
      data-panel={layout.panel ? 'open' : 'closed'}
      // 상태 전이도 판이 붙는 수업은 좁은 화면에서 3D 화면을 더 높게 써요. 판 아래에 장면이 남아요.
      data-tall={hasStateDiagram(lesson) || undefined}
    >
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
          <Step id="prev-lesson" to={lessons[index - 1]} label="이전" arrow="←" lead />
          <p className="where" id="lesson-where">
            <b>{kicker}</b>
            <span>{heading}</span>
          </p>
          <Step id="next-lesson" to={lessons[index + 1]} label="다음" arrow="→" />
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

      <LessonNav current={lesson} done={done} checks={checks} collapsed={!layout.nav} />

      <main className="stage">
        <StageCanvas onReady={setStage} onFailed={failStage} />
        <div className="stage-overlay" ref={setOverlay} />
        <div className="stage-toolbar" role="toolbar" aria-label="3D 화면">
          {view && views.length > 1 ? (
            <ViewToggle lesson={lesson} views={views} view={view} onChange={(next) => savedView.set(next)} />
          ) : null}
          {stage ? <LabelsToggle mode={labels} hasWires={hasWires} onChange={(next) => savedLabels.set(next)} /> : null}
          {hasSound(lesson) ? <SoundToggle on={sound} onChange={(next) => savedSound.set(next)} /> : null}
          <span className="hint">드래그 회전 · 스크롤 확대</span>
          <button type="button" id="reset-view" title="화면 초기화 (R)" onClick={() => stage?.resetView(true)}>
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
        labels={labels}
        pins={pins}
        open={layout.panel}
        onStarted={markDone}
      />
      {children}
    </div>
  );
}
