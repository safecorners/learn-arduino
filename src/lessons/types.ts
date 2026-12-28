import type * as THREE from 'three';
import type { WireSignal } from '../circuit/signals';
import type { Behaviour, Circuit, CircuitContext, CircuitView } from '../circuit/types';
import type { Stage, StageView } from '../scene/stage';

export type Value = number | boolean | string;
export type Values = Record<string, Value>;

export type PartId = string;
export type LayoutPartName = string;

interface ParamBase {
  key: string;
  label: string;
  view?: CircuitView;
  on?: PartId;
  pair?: PartId | readonly PartId[];
}

export interface RangeParam extends ParamBase {
  type: 'range';
  min: number;
  max: number;
  step: number;
  value: number;
  unit?: string;
}

export interface ToggleParam extends ParamBase {
  type: 'toggle';
  value: boolean;
}

export interface ChoiceOption {
  value: string;
  label: string;
  note?: string;
  color?: string;
}

export interface ChoiceParam extends ParamBase {
  type: 'choice';
  value: string;
  options: ChoiceOption[];
}

export type Param = RangeParam | ToggleParam | ChoiceParam;

export interface SimIO {
  log(line: string): void;
  highlight(snippet: string | null, nth?: number): void;
  pin(name: string, level: number): void;
}

export type IconName =
  | 'board'
  | 'chip'
  | 'usb'
  | 'jack'
  | 'pins'
  | 'analog'
  | 'power'
  | 'reset'
  | 'led'
  | 'traffic'
  | 'breadboard'
  | 'component'
  | 'wire';

export interface PartInfo {
  id: PartId;
  name: string;
  icon: IconName;
  about?: string;
  detail?: string;
  onBoard?: LayoutPartName[];
  noDot?: boolean;
  dotShift?: { x: number; z: number };
  yields?: boolean;
  areas?: PartArea[];
}

export interface PartArea {
  name: string;
  about: string;
  onBoard: LayoutPartName[];
}

export interface Rig {
  parts?: Record<PartId, THREE.Object3D>;
  wireAnchors?: THREE.Vector3[];
  wires?: THREE.Object3D[];
  wirePaths?: THREE.Curve<THREE.Vector3>[];
  signals?(): readonly WireSignal[];
  setFlow?(on: boolean): void;
  setValues(values: Values): void;
  start(io: SimIO): void;
  update(now: number, dt: number): void;
  stop(): void;
  dispose(): void;
}

export interface WireInfo {
  pin: string;
  to: string;
  color: string;
  colorName: string;
  note: string;
  part?: PartId;
}

export interface Wiring {
  intro: string;
  wires: WireInfo[];
}

export interface Check {
  id: string;
  label: string;
}

export interface LessonSource {
  day: number;
  step: string;
  file?: string;
}

interface LessonBase {
  id: string;
  title: string;
  tag?: string;
  summary: string;
  tips: string[];
  checks: Check[];
  finish?: 'run-and-checks';
  source?: LessonSource;
  params: Param[];
  code?: string;
  derive?(values: Values): Values;
}

export interface SceneContext {
  stage: Stage;
  values: Values;
}

export interface SceneLesson extends LessonBase {
  view?: StageView;
  parts?: PartInfo[];
  mount(ctx: SceneContext): Rig;
}

export interface CircuitLesson<C extends Circuit = Circuit> extends LessonBase {
  circuit: C;
  views?: readonly CircuitView[];
  program(ctx: CircuitContext<C>): Behaviour;
}

export type Lesson = SceneLesson | CircuitLesson;

export function isCircuitLesson(lesson: Lesson): lesson is CircuitLesson {
  return 'circuit' in lesson;
}

export function circuitLesson<C extends Circuit>(lesson: CircuitLesson<C>): CircuitLesson {
  return lesson as unknown as CircuitLesson;
}

export interface Unit {
  id: string;
  day?: number;
  title: string;
  subtitle?: string;
  lessons: Lesson[];
}

export function defaults(lesson: Lesson): Values {
  return Object.fromEntries(lesson.params.map((p) => [p.key, p.value]));
}

export function isVisible(param: Param, currentView?: CircuitView): boolean {
  return !param.view || param.view === currentView;
}
