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
import type { Inspecting } from '@/lib/return-focus';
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
import { StageOverlay, type SimScene } from './stage/StageOverlay';

interface Sim {
  rig: Rig;
  runner: Runner;
  applied: Values;
}

function useLessonValues(lesson: Lesson) {
  const stored = usePersistent(savedValues)[lesson.id];
  const values = useMemo<Values>(() => ({ ...defaults(lesson), ...stored }), [lesson, stored]);
  const save = (next: Values) => savedValues.set({ ...savedValues.get(), [lesson.id]: next });

  function setValue(key: string, value: Value): Values {
    const next = { ...values, [key]: value };
    save(next);
    return next;
  }

  function reset(keys: readonly string[]): void {
    save(resetValues(lesson, values, keys));
  }

  return { values, setValue, reset };
}

interface WorkbenchProps {
  lesson: Lesson;
  kicker: string;
  heading: string;
  view: CircuitView | undefined;
  stage: Stage | null;
  stageFailed: boolean;
  overlay: HTMLElement | null;
  tools: HTMLElement | null;
  labels: LabelMode;
  flow: boolean;
  pins: Store<PinStates>;
  open: boolean;
  onStarted(lessonId: string): void;
}

export function Workbench({ lesson, kicker, heading, view, stage, stageFailed, overlay, tools, labels, flow, pins, open, onStarted }: WorkbenchProps) {
  const { values, setValue, reset } = useLessonValues(lesson);
  const [runState, setRunState] = useState<RunState>('idle');
  const [flash, setFlash] = useState<Flash | null>(null);
  const [serial] = useState(() => createStore<SerialLine[]>(NO_LINES));
  const [activeLine] = useState(() => createStore<ActiveLine | null>(null));

  const sim = useRef<Sim | null>(null);
  const panel = useRef<HTMLElement>(null);
  const [scene] = useState(() => createStore<SimScene | null>(null));
  const mounted = useStore(scene);
  const [inspecting, setInspecting] = useState<(Inspecting & { view: CircuitView | undefined }) | null>(null);
  if (inspecting && inspecting.view !== view) setInspecting(null);
  const inspect = useCallback((next: Inspecting | null) => setInspecting(next && { ...next, view }), [view]);

  const mountRig = useEffectEvent((target: Stage) => {
    const ctx: SceneContext = { stage: target, values };
    const rig = isCircuitLesson(lesson) ? mountCircuit(lesson, view ?? 'module', ctx) : lesson.mount(ctx);
    rig.setFlow?.(flow);
    return { rig, applied: values };
  });
  const notifyStarted = useEffectEvent(() => onStarted(lesson.id));
  const wiring = useMemo(() => wiringOf(lesson, view), [lesson, view]);
  const parts = useMemo(() => partsOf(lesson, view), [lesson, view]);
  const controls = useMemo(
    () => routeParams(lesson, view, stageFailed ? null : parts.map((part) => part.id)),
    [lesson, view, stageFailed, parts],
  );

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
    scene.set({
      parts: rig.parts ?? {},
      wireAnchors: rig.wireAnchors ?? [],
      wires: rig.wires ?? [],
      wirePaths: rig.wirePaths ?? [],
      signals: rig.signals,
    });

    return () => {
      sim.current = null;
      scene.set(null);
      stage.setTick(null);
      runner.setRig(null);
      rig.dispose();
      stage.clearLesson();
      stage.markPin(null);
      pins.set(NO_PINS);
    };
  }, [stage, lesson, view, pins, serial, activeLine, scene]);

  useEffect(() => {
    sim.current?.rig.setFlow?.(flow);
  }, [flow]);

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

  function showControl(key: string, nth: number) {
    const inPanel = controls.sketch.some((param) => param.key === key);
    const part = inPanel ? undefined : Object.keys(controls.byPart).find((id) => controls.byPart[id].some((param) => param.key === key));
    if (part && stage) setInspecting({ part, from: { key, nth }, nonce: (inspecting?.nonce ?? 0) + 1, view });
    else revealParam(panel.current, key);
  }

  function toggleRun() {
    sim.current?.runner.toggle();
  }

  const running = runState !== 'idle';
  const hasSketch = lesson.code !== undefined;

  const runFromKey = useEffectEvent((event: KeyboardEvent) => {
    if (!event.repeat) toggleRun();
  });
  useEffect(() => {
    if (!hasSketch) return;
    return onShortcut('run', (_, event) => runFromKey(event));
  }, [hasSketch]);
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
        <LessonInfo lesson={lesson} kicker={kicker} heading={heading} canRun={!stageFailed} />

        {hasSketch ? (
          <section className="sketch" id="sketch" aria-labelledby="sketch-title">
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
      {stage && mounted && overlay
        ? createPortal(
            <StageOverlay
              stage={stage}
              host={overlay}
              tools={tools}
              parts={parts}
              scene={mounted}
              wiring={wiring}
              labels={labels}
              flow={flow}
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
