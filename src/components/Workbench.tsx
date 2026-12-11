'use client';

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { mountCircuit } from '@/circuit/assemble';
import type { CircuitView } from '@/circuit/types';
import { hasStateDiagram, panelsOf, partsOf, stageViewOf, wiringOf } from '@/circuit/views';
import {
  defaults,
  holdKeys,
  isCircuitLesson,
  type Lesson,
  type Rig,
  type SceneContext,
  type SimIO,
  type Value,
  type Values,
} from '@/lessons/types';
import { routeParams } from '@/lib/controls';
import type { LabelMode } from '@/lib/labels';
import { addSample, NO_RECORD, type MeasureRecord } from '@/lib/measure';
import { savedValues, usePersistent } from '@/lib/persist';
import { onShortcut } from '@/lib/shortcuts';
import { serialBaud, sketchLines, sketchSource } from '@/lib/sketch';
import { speaker } from '@/lib/sound';
import { createStore, useStore, type Store } from '@/lib/store';
import type { Stage } from '@/scene/stage';
import { Runner, type RunState } from '@/sim/runner';
import { CodePanel, type ActiveLine, type Flash } from './CodePanel';
import { CopyButton } from './CopyButton';
import { LessonInfo } from './LessonInfo';
import { MeasureLog } from './MeasureLog';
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

const NOT_HELD: Values = {};

/**
 * 수업의 실험 값. 기본값 위에 사용자가 바꿔 둔 값(localStorage)을 덮어써요.
 * 누르고 있는 동안만 참인 값(버튼)은 저장하지 않고 이 화면에만 둬요.
 */
function useLessonValues(lesson: Lesson) {
  const stored = usePersistent(savedValues)[lesson.id];
  const [held, setHeld] = useState<Values>(NOT_HELD);
  const holds = useMemo(() => new Set(holdKeys(lesson)), [lesson]);
  const values = useMemo<Values>(() => ({ ...defaults(lesson), ...stored, ...held }), [lesson, stored, held]);

  /** 값을 바꾸고, 맞물린 값까지 고친 결과를 돌려줘요. */
  function setValue(key: string, value: Value): Values {
    const next = { ...values, [key]: value };
    lesson.constrain?.(next, key);
    savedValues.set({
      ...savedValues.get(),
      [lesson.id]: Object.fromEntries(Object.entries(next).filter(([name]) => !holds.has(name))),
    });
    return next;
  }

  /** 누르거나 뗐어요. 같은 값을 다시 알리면 아무 일도 없어요. */
  function hold(key: string, value: Value): void {
    setHeld((now) => ((now[key] ?? false) === value ? now : { ...now, [key]: value }));
  }

  /** 적어 준 값만 기본값으로 되돌려요. 조작 카드와 스케치 값이 각자 자기 값을 되돌려요. */
  function reset(keys: readonly string[]): void {
    const base = defaults(lesson);
    const next = { ...values };
    for (const key of keys) {
      next[key] = base[key];
      lesson.constrain?.(next, key);
    }
    savedValues.set({
      ...savedValues.get(),
      [lesson.id]: Object.fromEntries(Object.entries(next).filter(([name]) => !holds.has(name))),
    });
    if (keys.some((key) => holds.has(key))) setHeld(NOT_HELD);
  }

  return { values, setValue, hold, isHold: (key: string) => holds.has(key), reset };
}

interface WorkbenchProps {
  lesson: Lesson;
  /** 제목 위의 작은 글: 묶음과 순서 (예: "1일차 · 2/3") */
  kicker: string;
  /** 번호를 붙인 수업 제목 (예: "1. 보드 알아보기") */
  heading: string;
  /** 회로 보기(모듈, 브레드보드). 회로를 선언하지 않은 수업은 없어요. */
  view: CircuitView | undefined;
  /** 3D 장면. 준비되기 전에는 null이에요. */
  stage: Stage | null;
  /** 3D 화면을 열 수 없는지 (WebGL이 없을 때). 그러면 부품의 값도 수업 패널에 놓아요. */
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
 * 수업 하나의 오른쪽 패널(설명, 측정 기록, 스케치), 3D 화면 위의 카드, 그리고 시뮬레이션이에요.
 * 수업마다 key를 달리해서 새로 만들기 때문에, 탭이나 실행 상태 같은 것은 수업을 옮기면 처음으로 돌아가요.
 */
export function Workbench({ lesson, kicker, heading, view, stage, stageFailed, overlay, labels, pins, open, onStarted }: WorkbenchProps) {
  const { values, setValue, hold, isHold, reset } = useLessonValues(lesson);
  const [runState, setRunState] = useState<RunState>('idle');
  const [flash, setFlash] = useState<Flash | null>(null);
  const [serial] = useState(() => createStore<SerialLine[]>(NO_LINES));
  const [activeLine] = useState(() => createStore<ActiveLine | null>(null));
  // 측정 기록은 이 수업을 보는 동안만 남아요. 실행을 멈췄다 다시 해도 이어서 모아요.
  const [record, setRecord] = useState<MeasureRecord>(NO_RECORD);

  const sim = useRef<Sim | null>(null);
  /** 방금 사용자가 바꾼 파라미터. Rig에 값을 전할 때 한 번 쓰고 지워요. */
  const changed = useRef<string | undefined>(undefined);
  const panel = useRef<HTMLElement>(null);
  const sketchSection = useRef<HTMLElement>(null);
  /** 3D 장면에 올라간 부품과 전선의 자리. 부품을 올리고 나서야 알 수 있어요. */
  const [scene] = useState(() => createStore<SimScene | null>(null));
  const mounted = useStore(scene);
  /** 조작 카드로 보고 있는 부품. 보기를 바꾸면 닫혀요. */
  const [picked, setPicked] = useState<(Inspecting & { view: CircuitView | undefined }) | null>(null);
  const inspecting = picked && picked.view === view ? picked : null;
  const inspect = useCallback((next: Inspecting | null) => setPicked(next && { ...next, view }), [view]);

  // effect 안에서 "지금" 값과 콜백을 읽어요. 값이 바뀔 때마다 부품을 다시 만들지 않으려는 거예요.
  const changeFromScene = useEffectEvent((key: string, value: Value) => handleChange(key, value));
  const mountRig = useEffectEvent((target: Stage) => {
    const ctx: SceneContext = { stage: target, values, setValue: changeFromScene };
    // 회로를 선언한 수업은 선언대로 부품과 전선을 만들고(항상 보기가 있어요), 나머지는 수업이 직접 만들어요.
    const rig = isCircuitLesson(lesson) ? mountCircuit(lesson, view ?? 'module', ctx) : lesson.mount(ctx);
    return { rig, applied: values };
  });
  const notifyStarted = useEffectEvent(() => onStarted(lesson.id));
  /** 스케치가 시리얼로 보낸 줄이 측정값이면, 지금 실험 값의 상황에 기록해요. */
  const recordSample = useEffectEvent((line: string) => {
    const spec = lesson.measure;
    const value = spec?.read(line) ?? null;
    const row = spec && value !== null ? spec.row(values) : null;
    if (row !== null && value !== null) setRecord((now) => addSample(now, row, value));
  });
  // 배선 카드는 3D 전선과 같은 계획에서 나와요. 보기를 바꾸면 함께 바뀌어요.
  const wiring = useMemo(() => wiringOf(lesson, view), [lesson, view]);
  const parts = useMemo(() => partsOf(lesson, view), [lesson, view]);
  // 값이 놓일 자리: 부품의 조작 카드, 스케치 값, 측정 기록
  const controls = useMemo(
    () => routeParams(lesson, values, view, stageFailed ? null : [...parts.map((part) => part.id), ...panelsOf(lesson)]),
    [lesson, values, view, stageFailed, parts],
  );

  // 3D 장면에 부품을 올리고, 실행기를 화면(시리얼, 실행 줄, 핀 표시)과 이어요.
  useEffect(() => {
    if (!stage) return;
    const { board } = stage;
    let txTimer = 0;
    let lineId = 0;

    const show = (text: string, kind: SerialLine['kind']) =>
      serial.set((lines) => [...lines.slice(1 - MAX_SERIAL_LINES), { id: lineId++, text, kind }]);
    const io: SimIO = {
      log: (text) => show(text, 'note'),
      serial(text) {
        show(text, 'serial');
        recordSample(text);
        // 스케치가 시리얼로 보낼 때 보드의 TX LED가 깜빡여요.
        board.led('TX').setLevel(1);
        clearTimeout(txTimer);
        txTimer = window.setTimeout(() => board.led('TX').setLevel(0), 40);
      },
      highlight(snippet, nth = 0) {
        const now = activeLine.get();
        if (snippet === null ? now === null : now?.snippet === snippet && now.nth === nth) return;
        activeLine.set(snippet === null ? null : { snippet, nth });
      },
      pin(name, level, mode) {
        pins.set((all) => {
          const now = all[name];
          return now?.level === level && now.mode === mode ? all : { ...all, [name]: { level, mode } };
        });
        // 보드의 L LED는 13번 핀과 연결되어 있어요.
        if (name === 'D13') board.led('L').setLevel(level);
      },
      tone: (source, on) => speaker.set(source, on),
    };
    const runner = new Runner(io, {
      onState(state) {
        setRunState(state);
        if (state === 'idle') {
          pins.set(NO_PINS);
          board.led('L').setLevel(0);
          speaker.silence();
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
    scene.set({ parts: rig.parts ?? {}, spans: rig.spans ?? {}, wireAnchors: rig.wireAnchors ?? [] });

    return () => {
      sim.current = null;
      scene.set(null);
      stage.setTick(null);
      runner.setRig(null); // 실행 중이면 멈춰요.
      rig.dispose();
      stage.clearLesson();
      stage.markPin(null);
      clearTimeout(txTimer);
      board.led('TX').setLevel(0);
      pins.set(NO_PINS);
      speaker.silence();
    };
    // 보기(모듈, 브레드보드)를 바꾸면 부품을 그 보기로 다시 만들어요. 실행 중이었다면 멈춰요.
  }, [stage, lesson, view, pins, serial, activeLine, scene]);

  // 값이 바뀌면 3D 부품에도 알려요. 어디서 바뀌었든(슬라이더, 기본값, 저장된 값 불러오기) 여기 한 곳을 지나요.
  useEffect(() => {
    const key = changed.current;
    changed.current = undefined;
    const current = sim.current;
    if (!current || current.applied === values) return;
    current.applied = values;
    current.rig.setValues(values, key);
  }, [values]);

  function handleChange(key: string, value: Value) {
    changed.current = key;
    // 누르는 값(버튼)은 스케치를 바꾸지 않아요.
    if (isHold(key)) return hold(key, value);
    const before = new Set(sketchLines(lesson, values));
    const after = sketchLines(lesson, setValue(key, value));
    const newLines = after.flatMap((text, i) => (before.has(text) ? [] : [i]));
    setFlash((now) => ({ key, seq: (now?.seq ?? 0) + 1, newLines }));
  }

  function handleReset(keys: readonly string[]) {
    reset(keys);
    setFlash(null);
  }

  /** 코드의 값 단추를 누르면 그 값의 조절기가 있는 곳(조작 카드, 스케치 값, 측정 기록)으로 가요. */
  function showControl(key: string) {
    const part = Object.keys(controls.byPart).find((id) => controls.byPart[id].some((param) => param.key === key));
    if (part && stage) setPicked({ part, focus: key, nonce: (picked?.nonce ?? 0) + 1, view });
    else revealParam(panel.current, key);
  }

  /**
   * 실행하면 실행 중인 코드 줄이 보이도록 오른쪽 패널을 내려요.
   * 값을 계속 바꿀 수 있게 "스케치 값"은 화면에 남기고, 위로는 올리지 않아요.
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
    // 브라우저는 사용자가 누른 순간에만 소리 장치를 깨울 수 있어요.
    if (runner.state === 'idle') speaker.unlock();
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
  // 통신 속도는 스케치의 Serial.begin()에서 읽어요. 값을 바꿔도 달라지지 않아서 기본값으로 한 번만 구해요.
  const baud = useMemo(() => serialBaud(sketchSource(lesson, defaults(lesson))), [lesson]);
  // 조작 카드에 놓이지 않은 값은 모두 여기서 기본값으로 되돌려요 (지금 보이지 않는 값도 함께).
  const partKeys = new Set(Object.values(controls.byPart).flatMap((list) => list.map((param) => param.key)));
  const otherKeys = lesson.params.filter((param) => !partKeys.has(param.key)).map((param) => param.key);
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

        {lesson.measure ? (
          <MeasureLog
            spec={lesson.measure}
            record={record}
            values={values}
            params={controls.measure}
            onChange={handleChange}
            onClear={() => setRecord(NO_RECORD)}
          />
        ) : null}

        {/* 스케치 없는 수업(회로만 꾸미는 수업)은 스케치와 실행 단추, 시리얼 모니터를 보여 주지 않아요. */}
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
            <SerialMonitor lines={serial} state={runState} baud={baud} />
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
              diagram={hasStateDiagram(lesson)}
              onInspect={inspect}
              onChange={handleChange}
              onReset={handleReset}
              onToggleRun={toggleRun}
            />,
            overlay,
          )
        : null}
    </>
  );
}
