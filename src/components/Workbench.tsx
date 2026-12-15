'use client';

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { mountCircuit } from '@/circuit/assemble';
import type { CircuitView } from '@/circuit/types';
import { partsOf, stageViewOf, wiringOf } from '@/circuit/views';
import { defaults, isCircuitLesson, type Lesson, type Rig, type SceneContext, type SimIO, type Value, type Values } from '@/lessons/types';
import { panelKeys, resetValues, routeParams } from '@/lib/controls';
import type { LabelMode } from '@/lib/labels';
import { savedValues, usePersistent } from '@/lib/persist';
import { onShortcut } from '@/lib/shortcuts';
import { sketchLines, sketchSource } from '@/lib/sketch';
import { createStore, useStore, type Store } from '@/lib/store';
import type { Stage } from '@/scene/stage';
import { Runner, type RunState } from '@/sim/runner';
import { CodePanel, type ActiveLine, type Flash } from './CodePanel';
import { CopyButton } from './CopyButton';
import { LessonInfo } from './LessonInfo';
import { ParamPanel, revealParam } from './ParamPanel';
import { NO_PINS, type PinStates } from './PinReadout';
import { MAX_SERIAL_LINES, NO_LINES, SerialMonitor, type SerialLine } from './SerialMonitor';
import { StageOverlay, type Inspecting, type SimScene } from './stage/StageOverlay';

/** 3D 장면에 올린 수업 하나: 부품(Rig)과 실행기(Runner), 그리고 Rig에 마지막으로 전한 값 */
interface Sim {
  rig: Rig;
  runner: Runner;
  applied: Values;
}

/** 수업의 실험 값. 기본값 위에 사용자가 바꿔 둔 값(localStorage)을 덮어써요. */
function useLessonValues(lesson: Lesson) {
  const stored = usePersistent(savedValues)[lesson.id];
  const values = useMemo<Values>(() => ({ ...defaults(lesson), ...stored }), [lesson, stored]);
  const save = (next: Values) => savedValues.set({ ...savedValues.get(), [lesson.id]: next });

  /** 값을 바꾸고, 바꾼 결과를 돌려줘요. */
  function setValue(key: string, value: Value): Values {
    const next = { ...values, [key]: value };
    save(next);
    return next;
  }

  /** 적어 준 값만 기본값으로 되돌려요. 조작 카드는 그 카드에 보이는 값만 되돌려요. */
  function reset(keys: readonly string[]): void {
    save(resetValues(lesson, values, keys));
  }

  return { values, setValue, reset };
}

interface WorkbenchProps {
  lesson: Lesson;
  /** 제목 위의 작은 글: 묶음의 이름 (예: "1일차") */
  kicker: string;
  /** 번호를 붙인 수업 제목 (예: "1. 보드 알아보기") */
  heading: string;
  /** 회로 보기(모듈, 브레드보드). 회로를 선언하지 않은 수업은 없어요. */
  view: CircuitView | undefined;
  /** 3D 장면. 준비되기 전에는 null이에요. */
  stage: Stage | null;
  /** 3D 화면을 열 수 없는지 (WebGL이 없을 때). 그러면 조작 카드가 없어서 값을 모두 수업 패널에 놓아요. */
  stageFailed: boolean;
  /** 3D 화면 위에 얹은 층. 부품 카드와 조작 카드를 여기에 그려요. */
  overlay: HTMLElement | null;
  /** 3D 화면에 무엇의 카드를 보여 줄지 */
  labels: LabelMode;
  pins: Store<PinStates>;
  /** 수업 패널이 펴져 있는지. 접어도 시뮬레이션은 그대로 돌아요. */
  open: boolean;
  /** 스케치가 처음 실행되기 시작했을 때 */
  onStarted(lessonId: string): void;
}

/**
 * 수업 하나의 오른쪽 패널(설명, 스케치), 3D 화면 위의 카드, 그리고 시뮬레이션이에요.
 * 수업마다 key를 달리해서 새로 만들기 때문에, 탭이나 실행 상태 같은 것은 수업을 옮기면 처음으로 돌아가요.
 */
export function Workbench({ lesson, kicker, heading, view, stage, stageFailed, overlay, labels, pins, open, onStarted }: WorkbenchProps) {
  const { values, setValue, reset } = useLessonValues(lesson);
  const [runState, setRunState] = useState<RunState>('idle');
  const [flash, setFlash] = useState<Flash | null>(null);
  const [serial] = useState(() => createStore<SerialLine[]>(NO_LINES));
  const [activeLine] = useState(() => createStore<ActiveLine | null>(null));

  const sim = useRef<Sim | null>(null);
  const panel = useRef<HTMLElement>(null);
  const sketchSection = useRef<HTMLElement>(null);
  /** 3D 장면에 올라간 부품과 전선의 자리. 부품을 올리고 나서야 알 수 있어요. */
  const [scene] = useState(() => createStore<SimScene | null>(null));
  const mounted = useStore(scene);
  /** 조작 카드로 보고 있는 부품과, 그 카드를 연 보기 */
  const [inspecting, setInspecting] = useState<(Inspecting & { view: CircuitView | undefined }) | null>(null);
  // 보기를 바꾸면 카드를 닫아요. 가려 두기만 하면 그 보기로 돌아왔을 때 저절로 다시 열려요.
  // effect에서 비우면 예전 카드로 한 번 그린 뒤 다시 그리게 돼서, React 문서대로 그리는 중에 조건을 걸고 비워요.
  if (inspecting && inspecting.view !== view) setInspecting(null);
  const inspect = useCallback((next: Inspecting | null) => setInspecting(next && { ...next, view }), [view]);

  // effect 안에서 "지금" 값과 콜백을 읽어요. 값이 바뀔 때마다 부품을 다시 만들지 않으려는 거예요.
  const mountRig = useEffectEvent((target: Stage) => {
    const ctx: SceneContext = { stage: target, values };
    // 회로를 선언한 수업은 선언대로 부품과 전선을 만들고(항상 보기가 있어요), 나머지는 수업이 직접 만들어요.
    const rig = isCircuitLesson(lesson) ? mountCircuit(lesson, view ?? 'module', ctx) : lesson.mount(ctx);
    return { rig, applied: values };
  });
  const notifyStarted = useEffectEvent(() => onStarted(lesson.id));
  // 배선 카드는 3D 전선과 같은 계획에서 나와요. 보기를 바꾸면 함께 바뀌어요.
  const wiring = useMemo(() => wiringOf(lesson, view), [lesson, view]);
  const parts = useMemo(() => partsOf(lesson, view), [lesson, view]);
  // 값이 놓일 자리: 부품의 조작 카드. 놓일 카드가 없으면(3D 화면이 없을 때) 수업 패널
  const controls = useMemo(
    () => routeParams(lesson, view, stageFailed ? null : parts.map((part) => part.id)),
    [lesson, view, stageFailed, parts],
  );

  // 3D 장면에 부품을 올리고, 실행기를 화면(실행 기록, 실행 줄, 핀 표시)과 이어요.
  useEffect(() => {
    if (!stage) return;
    const { board } = stage;
    let lineId = 0;

    const io: SimIO = {
      log: (text) => serial.set((lines) => [...lines.slice(1 - MAX_SERIAL_LINES), { id: lineId++, text }]),
      highlight(snippet, nth = 0) {
        const now = activeLine.get();
        if (snippet === null ? now === null : now?.snippet === snippet && now.nth === nth) return;
        activeLine.set(snippet === null ? null : { snippet, nth });
      },
      pin(name, level) {
        pins.set((all) => (all[name] === level ? all : { ...all, [name]: level }));
        // 보드의 L LED는 13번 핀과 연결되어 있어요.
        if (name === 'D13') board.led('L').setLevel(level);
      },
    };
    const runner = new Runner(io, {
      onState(state) {
        setRunState(state);
        if (state === 'idle') {
          pins.set(NO_PINS);
          board.led('L').setLevel(0);
        }
      },
      onClear: () => serial.set(NO_LINES),
      onStarted: () => notifyStarted(),
    });

    stage.setView(stageViewOf(lesson, view));
    const { rig, applied } = mountRig(stage);
    stage.fit();
    runner.setRig(rig);
    stage.setTick((now, dt) => runner.tick(now, dt));
    sim.current = { rig, runner, applied };
    scene.set({ parts: rig.parts ?? {}, wireAnchors: rig.wireAnchors ?? [] });

    return () => {
      sim.current = null;
      scene.set(null);
      stage.setTick(null);
      runner.setRig(null); // 실행 중이면 멈춰요.
      rig.dispose();
      stage.clearLesson();
      stage.markPin(null);
      pins.set(NO_PINS);
    };
    // 보기(모듈, 브레드보드)를 바꾸면 부품을 그 보기로 다시 만들어요. 실행 중이었다면 멈춰요.
  }, [stage, lesson, view, pins, serial, activeLine, scene]);

  // 값이 바뀌면 3D 부품에도 알려요. 어디서 바뀌었든(슬라이더, 기본값, 저장된 값 불러오기) 여기 한 곳을 지나요.
  useEffect(() => {
    const current = sim.current;
    if (!current || current.applied === values) return;
    current.applied = values;
    current.rig.setValues(values);
  }, [values]);

  function handleChange(key: string, value: Value, from: Flash['from'] = 'panel') {
    const before = new Set(sketchLines(lesson, values));
    const after = sketchLines(lesson, setValue(key, value));
    const newLines = after.flatMap((text, i) => (before.has(text) ? [] : [i]));
    setFlash((now) => ({ key, seq: (now?.seq ?? 0) + 1, newLines, from }));
  }

  function handleReset(keys: readonly string[]) {
    reset(keys);
    setFlash(null);
  }

  /**
   * 코드의 값 단추를 누르면 그 값이 있는 부품의 조작 카드를 열고 조절기로 가요.
   * 놓일 카드가 없어서 수업 패널에 남은 값이면(3D 화면이 없을 때) 패널의 조절기로 가요.
   * nth: 누른 단추가 코드에 나오는 그 값의 단추 가운데 몇 번째인지. 카드를 닫으면 그 단추로 돌아와요.
   */
  function showControl(key: string, nth: number) {
    const inPanel = controls.sketch.some((param) => param.key === key);
    const part = inPanel ? undefined : Object.keys(controls.byPart).find((id) => controls.byPart[id].some((param) => param.key === key));
    if (part && stage) setInspecting({ part, from: { key, nth }, nonce: (inspecting?.nonce ?? 0) + 1, view });
    else revealParam(panel.current, key);
  }

  /**
   * 실행하면 실행 중인 코드 줄이 보이도록 오른쪽 패널을 내려요.
   * 스케치의 머리(제목, 복사와 실행 단추)는 화면에 남기고, 위로는 올리지 않아요.
   */
  function revealSketch() {
    const box = panel.current;
    const sketch = sketchSection.current;
    if (!box || !sketch) return;
    const view = box.getBoundingClientRect();
    const hidden = sketch.getBoundingClientRect().bottom - view.bottom;
    const room = sketch.getBoundingClientRect().top - view.top;
    const top = Math.min(hidden, room);
    if (top <= 0) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollBy({ top, behavior: calm ? 'auto' : 'smooth' });
  }

  function toggleRun() {
    const runner = sim.current?.runner;
    if (!runner) return;
    runner.toggle();
    if (runner.state !== 'idle') revealSketch();
  }

  const running = runState !== 'idle';
  const hasSketch = lesson.code !== undefined;

  // Space: 실행 단추처럼 스케치를 실행하고 멈춰요. 단추나 슬라이더, 체크 칸에 초점이 있으면 그쪽이 먼저예요.
  // 누르고 있어도 한 번만 들어요. 스케치가 없는 수업은 받지 않아서 Space를 건드리지 않아요.
  const runFromKey = useEffectEvent((event: KeyboardEvent) => {
    if (!event.repeat) toggleRun();
  });
  useEffect(() => {
    if (!hasSketch) return;
    return onShortcut('run', (_, event) => runFromKey(event));
  }, [hasSketch]);
  // 놓일 카드가 없는 값의 자리. 3D 화면이 있으면 지금 수업에는 그런 값이 없어서 보이지 않아요.
  const otherKeys = panelKeys(lesson, controls);
  const valuesBlock = controls.sketch.length ? (
    <div className="sketch-values" id="params" role="group" aria-labelledby="params-title">
      <div className="sub-head">
        <h4 id="params-title">{hasSketch ? '스케치 값' : '실험 값'}</h4>
        <button type="button" className="ghost" id="reset-values" onClick={() => handleReset(otherKeys)}>
          기본값
        </button>
      </div>
      <ParamPanel params={controls.sketch} values={values} onChange={handleChange} />
    </div>
  ) : null;
  return (
    <>
      <aside className="panel" id="panel" ref={panel} hidden={!open}>
        <LessonInfo lesson={lesson} kicker={kicker} heading={heading} />

        {/* 스케치 없는 수업(회로만 꾸미는 수업)은 스케치와 실행 단추, 실행 기록을 보여 주지 않아요. */}
        {hasSketch ? (
          <section className="sketch" id="sketch" aria-labelledby="sketch-title" ref={sketchSection}>
            <div className="section-head">
              <h3 id="sketch-title">스케치</h3>
              <div className="actions">
                <CopyButton getText={() => sketchSource(lesson, values)} />
                <button
                  type="button"
                  className={running ? 'primary is-running' : 'primary'}
                  id="run-sketch"
                  disabled={!stage}
                  title={running ? '멈춤 (Space)' : '실행 (Space)'}
                  aria-keyshortcuts="Space"
                  onClick={toggleRun}
                >
                  {running ? '■ 멈춤' : '▶ 실행'}
                </button>
              </div>
            </div>
            {valuesBlock}
            <CodePanel lesson={lesson} values={values} flash={flash} active={activeLine} onParamClick={showControl} />
            <SerialMonitor lines={serial} state={runState} />
          </section>
        ) : valuesBlock ? (
          <section className="params">{valuesBlock}</section>
        ) : null}
      </aside>
      {/* 3D 화면 위의 것: 부품 카드, 배선 카드, 조작 카드. 값과 실행 상태를 여기서 갖고 있어서 여기서 그려요. */}
      {stage && mounted && overlay
        ? createPortal(
            <StageOverlay
              stage={stage}
              host={overlay}
              parts={parts}
              scene={mounted}
              wiring={wiring}
              labels={labels}
              values={values}
              controls={controls.byPart}
              inspecting={inspecting}
              running={hasSketch ? running : null}
              onInspect={inspect}
              onChange={(key, value) => handleChange(key, value, 'card')}
              onReset={handleReset}
              onToggleRun={toggleRun}
            />,
            overlay,
          )
        : null}
    </>
  );
}
