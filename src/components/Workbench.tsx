'use client';

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { mountCircuit } from '@/circuit/assemble';
import { pinLabel } from '@/circuit/pins';
import type { CircuitView } from '@/circuit/types';
import { stageViewOf, wiringOf } from '@/circuit/views';
import {
  defaults,
  isCircuitLesson,
  type Lesson,
  type Rig,
  type SceneContext,
  type SimIO,
  type Value,
  type Values,
  type WireInfo,
} from '@/lessons/types';
import { addSample, NO_RECORD, type MeasureRecord } from '@/lib/measure';
import { savedValues, usePersistent } from '@/lib/persist';
import { serialBaud, sketchLines, sketchSource } from '@/lib/sketch';
import { createStore, type Store } from '@/lib/store';
import type { Stage } from '@/scene/stage';
import { Runner, type RunState } from '@/sim/runner';
import { CodePanel, type ActiveLine, type Flash } from './CodePanel';
import { CopyButton } from './CopyButton';
import { LessonInfo } from './LessonInfo';
import { MeasureLog } from './MeasureLog';
import { ParamPanel, type ParamPanelHandle } from './ParamPanel';
import { NO_PINS, type PinStates } from './PinReadout';
import { MAX_SERIAL_LINES, NO_LINES, SerialMonitor, type SerialLine } from './SerialMonitor';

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

  /** 값을 바꾸고, 맞물린 값까지 고친 결과를 돌려줘요. */
  function setValue(key: string, value: Value): Values {
    const next = { ...values, [key]: value };
    lesson.constrain?.(next, key);
    savedValues.set({ ...savedValues.get(), [lesson.id]: next });
    return next;
  }

  function reset(): void {
    savedValues.set(Object.fromEntries(Object.entries(savedValues.get()).filter(([id]) => id !== lesson.id)));
  }

  return { values, setValue, reset };
}

interface WorkbenchProps {
  lesson: Lesson;
  /** 제목 위의 작은 글: 묶음과 순서 (예: "1일차 · 2/3") */
  kicker: string;
  /** 회로 보기(모듈, 브레드보드). 회로를 선언하지 않은 수업은 없어요. */
  view: CircuitView | undefined;
  /** 3D 장면. 준비되기 전에는 null이에요. */
  stage: Stage | null;
  pins: Store<PinStates>;
  /** 수업 패널이 펴져 있는지. 접어도 시뮬레이션은 그대로 돌아요. */
  open: boolean;
  /** 스케치가 처음 실행되기 시작했을 때 */
  onStarted(lessonId: string): void;
}

/**
 * 수업 하나의 오른쪽 패널(설명, 실험 값, 스케치)과 시뮬레이션이에요.
 * 수업마다 key를 달리해서 새로 만들기 때문에, 탭이나 실행 상태 같은 것은 수업을 옮기면 처음으로 돌아가요.
 */
export function Workbench({ lesson, kicker, view, stage, pins, open, onStarted }: WorkbenchProps) {
  const { values, setValue, reset } = useLessonValues(lesson);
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
  const paramsSection = useRef<HTMLElement>(null);
  const sketchSection = useRef<HTMLElement>(null);
  const paramPanel = useRef<ParamPanelHandle>(null);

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
  // 배선 표는 3D 전선과 같은 계획에서 나와요. 보기를 바꾸면 함께 바뀌어요.
  const wiring = useMemo(() => wiringOf(lesson, view), [lesson, view]);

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
    runner.setRig(rig);
    stage.setTick((now, dt) => runner.tick(now, dt));
    sim.current = { rig, runner, applied };

    return () => {
      sim.current = null;
      stage.setTick(null);
      runner.setRig(null); // 실행 중이면 멈춰요.
      rig.dispose();
      stage.clearLesson();
      stage.markPin(null);
      clearTimeout(txTimer);
      board.led('TX').setLevel(0);
      pins.set(NO_PINS);
    };
    // 보기(모듈, 브레드보드)를 바꾸면 부품을 그 보기로 다시 만들어요. 실행 중이었다면 멈춰요.
  }, [stage, lesson, view, pins, serial, activeLine]);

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
    const before = new Set(sketchLines(lesson, values));
    const after = sketchLines(lesson, setValue(key, value));
    const newLines = after.flatMap((text, i) => (before.has(text) ? [] : [i]));
    changed.current = key;
    setFlash((now) => ({ key, seq: (now?.seq ?? 0) + 1, newLines }));
  }

  function handleReset() {
    reset();
    setFlash(null);
  }

  /**
   * 실행하면 실행 중인 코드 줄이 보이도록 오른쪽 패널을 내려요.
   * 값을 계속 바꿀 수 있게 "실험 값"은 화면에 남기고, 위로는 올리지 않아요.
   */
  function revealSketch() {
    const box = panel.current;
    const params = paramsSection.current;
    const sketch = sketchSection.current;
    if (!box || !params || !sketch) return;
    const view = box.getBoundingClientRect();
    const hidden = sketch.getBoundingClientRect().bottom - view.bottom;
    const room = params.getBoundingClientRect().top - view.top;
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

  // 배선 표에서 고른 전선의 보드 핀을 3D 화면에서 가리켜요.
  const pointPin = useCallback(
    (wire: WireInfo | null) => stage?.markPin(wire?.pin ?? null, wire ? pinLabel(wire.pin) : ''),
    [stage],
  );

  const running = runState !== 'idle';
  const hasSketch = lesson.code !== undefined;
  // 통신 속도는 스케치의 Serial.begin()에서 읽어요. 값을 바꿔도 달라지지 않아서 기본값으로 한 번만 구해요.
  const baud = useMemo(() => serialBaud(sketchSource(lesson, defaults(lesson))), [lesson]);
  return (
    <aside className="panel" id="panel" ref={panel} hidden={!open}>
      <LessonInfo lesson={lesson} kicker={kicker} wiring={wiring} onPoint={pointPin} />

      <section className="params" id="params" aria-labelledby="params-title" ref={paramsSection}>
        <div className="section-head">
          <h3 id="params-title">실험 값</h3>
          <button type="button" className="ghost" id="reset-values" onClick={handleReset}>
            기본값
          </button>
        </div>
        <ParamPanel ref={paramPanel} lesson={lesson} values={values} view={view} onChange={handleChange} />
      </section>

      {lesson.measure ? (
        <MeasureLog spec={lesson.measure} record={record} values={values} onClear={() => setRecord(NO_RECORD)} />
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
                onClick={toggleRun}
              >
                {running ? '■ 멈춤' : '▶ 실행'}
              </button>
            </div>
          </div>
          <CodePanel
            lesson={lesson}
            values={values}
            flash={flash}
            active={activeLine}
            onParamClick={(key) => paramPanel.current?.focus(key)}
          />
          <SerialMonitor lines={serial} state={runState} baud={baud} />
        </section>
      ) : null}
    </aside>
  );
}
