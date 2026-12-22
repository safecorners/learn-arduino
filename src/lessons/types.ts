import type * as THREE from 'three';
import type { WireSignal } from '../circuit/signals';
import type { Behaviour, Circuit, CircuitContext, CircuitView } from '../circuit/types';
import type { Stage, StageView } from '../scene/stage';

export type Value = number | boolean | string;
export type Values = Record<string, Value>;

interface ParamBase {
  key: string;
  label: string;
  /** 이 회로 보기에서만 보여요 (예: 브레드보드 보기의 LED 색). */
  view?: CircuitView;
  /**
   * 이 값을 조작하는 부품의 id (예: LED 색 → led). 3D 화면에서 그 부품을 누르면 뜨는 조작 카드에 놓여요.
   * 값에는 on이나 pair 가운데 하나를 꼭 적어요. 둘 다 없으면 놓일 카드가 없어서 수업 패널에 남아요 (테스트가 막아요).
   */
  on?: string;
  /**
   * 스케치를 바꾸는 값과 짝인 부품의 id (예: 깜빡임 간격 → board-led). 그 부품의 조작 카드에서 on인 값 아래에 놓여요.
   * 보기에 따라 부품이 달라지면 여럿을 적고, 화면에 있는 첫 부품에 놓여요. on과 함께 적지 않아요.
   */
  pair?: string | readonly string[];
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
  /** 3D 표시용 색 등 부가 정보 */
  color?: string;
}

export interface ChoiceParam extends ParamBase {
  type: 'choice';
  value: string;
  options: ChoiceOption[];
}

export type Param = RangeParam | ToggleParam | ChoiceParam;

/** 동작 모델(Rig)이 화면에 결과를 내보내는 통로 */
export interface SimIO {
  /** 실행 기록에 남기는 한 줄: 업로드 안내, 그리고 핀이 바뀐 것 */
  log(line: string): void;
  /** snippet이 들어 있는 nth번째 코드 줄을 강조해요. null이면 강조를 지워요. */
  highlight(snippet: string | null, nth?: number): void;
  /** 핀이 내보내는 값이 바뀌었어요. level: HIGH면 1, LOW면 0 */
  pin(name: string, level: number): void;
}

/** 부품 카드의 그림 이름. 그림은 components/stage/Icon.tsx에 있어요. */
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

/** 3D 화면의 부품 하나. 설명 카드와 조작 카드가 이것을 보여 줘요. */
export interface PartInfo {
  id: string;
  name: string;
  icon: IconName;
  /** 설명 카드에 보이는 한두 문장. 설명이 구역마다 따로인 부분(areas)은 적지 않아요: 이름표에 이름만 보여요. */
  about?: string;
  /** 조작 카드에서 더 보여 주는 글 (꽂는 방법 등) */
  detail?: string;
  /** 보드 위의 한 부분일 때: 설계 파일의 부품 이름 (Board.bounds()에 넘겨요) */
  onBoard?: string[];
  /**
   * 3D 화면에 점을 그리지 않아요. 점보다 작아서 점에 다 덮이는 부분(L LED)에 적어요: 켜진 것이 보여야 해요.
   * 카드와 점선, 눌러서 여는 것은 그대로예요.
   */
  noDot?: boolean;
  /**
   * 점을 윗면 한가운데에서 이만큼(mm) 옮겨 찍어요. x는 오른쪽, z는 앞쪽이에요.
   * 처음 시점에서 한가운데만 다른 부품 뒤에 있는 부분(리셋 버튼)에 적어요. 가려진 점은 카드까지 함께 감춰져요.
   */
  dotShift?: { x: number; z: number };
  /** 자리가 모자라 다른 카드를 밀어내거나 다른 점을 덮게 되면 이 부분의 카드를 놓지 않고 점만 남겨요. */
  yields?: boolean;
  /**
   * 한 부분 안에서 이름과 설명이 따로인 구역이에요 (디지털 핀의 두 핀 줄).
   * 점과 이름표는 그 부분에 하나지만, 마우스를 올렸을 때의 말풍선과 조작 카드의 설명은 구역마다 나와요.
   */
  areas?: PartArea[];
}

/** 한 부분 안의 구역 하나. onBoard는 그 구역에 드는 설계 파일의 부품 이름이에요. */
export interface PartArea {
  name: string;
  /** 말풍선과 조작 카드에 보이는 한 문장 */
  about: string;
  onBoard: string[];
}

/** 수업 하나의 3D 부품과 동작 모델 */
export interface Rig {
  /**
   * 부품 id → 3D 물체. 설명 카드의 점을 찍을 자리와, 눌러서 고를 때 써요.
   * 보드와 브레드보드, 보드 위의 부분(onBoard)은 적지 않아도 돼요.
   */
  parts?: Record<string, THREE.Object3D>;
  /** 배선 카드의 점을 찍을 자리: 전선마다 하나, 배선의 순서대로 */
  wireAnchors?: THREE.Vector3[];
  /** 점퍼선의 3D 물체: wireAnchors와 같은 차례예요. 올리고 누를 때 써요. 빼 둔 선은 숨겨져 있어요. */
  wires?: THREE.Object3D[];
  /** 점퍼선이 지나는 곡선(보드 핀에서 부품 쪽으로): wires와 같은 차례예요. 신호 꼬리표를 선 위에 놓을 때 써요. */
  wirePaths?: THREE.Curve<THREE.Vector3>[];
  /** 점퍼선마다 지금의 꼬리표, 흐름, 방향: wires와 같은 차례예요. 화면을 그릴 때마다 읽어요. */
  signals?(): readonly WireSignal[];
  /** 전류 흐름(구슬과 꼬리표)을 보여 줄지. 구슬은 3D 장면이 그려요. */
  setFlow?(on: boolean): void;
  setValues(values: Values): void;
  start(io: SimIO): void;
  update(now: number, dt: number): void;
  stop(): void;
  dispose(): void;
}

/** 전선 한 가닥: 보드의 어느 핀과 부품의 어느 단자를 잇는지 */
export interface WireInfo {
  /** 보드 핀 (uno-layout의 핀 이름: D9, 5V, GND.2 …) */
  pin: string;
  /** 부품 쪽 단자 */
  to: string;
  /** 전선 색(#hex)과 색 이름 */
  color: string;
  colorName: string;
  /** 이 선이 하는 일 */
  note: string;
  /** 이 선이 닿는 부품의 id. 그 부품의 조작 카드에 이 선이 나와요. */
  part?: string;
}

/** 수업의 배선 정보(핀 배치) */
export interface Wiring {
  intro: string;
  wires: WireInfo[];
}

/** 수업에서 학생이 직접 해 보고 표시하는 확인 항목 */
export interface Check {
  id: string;
  label: string;
}

/** 이 수업이 나온 원본 수업(10days-arduino)의 자리 */
export interface LessonSource {
  day: number;
  /** 원본 단계의 id */
  step: string;
  /** 원본 스케치 파일 이름. 기본값을 채운 코드가 이 파일과 같아야 해요. */
  file?: string;
}

interface LessonBase {
  id: string;
  title: string;
  /** 주제 꼬리표 (예: "첫 업로드") */
  tag?: string;
  summary: string;
  /** 백틱(`)으로 감싼 부분은 코드로 보여 줘요. */
  tips: string[];
  /** 직접 해 보고 표시하는 확인 항목. 수업마다 하나 이상 있어요. */
  checks: Check[];
  /**
   * 끝냄의 조건. 'run-and-checks'면 스케치를 한 번 실행하고 확인 항목도 모두 체크해야 끝나요.
   * 적지 않으면 스케치가 있는 수업은 실행만, 없는 수업은 확인만 봐요 (lib/progress.ts).
   */
  finish?: 'run-and-checks';
  source?: LessonSource;
  params: Param[];
  /** {{key}} 자리표시자가 들어간 아두이노 코드 템플릿. 없으면 스케치 없는 수업이에요. */
  code?: string;
  /** 코드 템플릿에만 쓰는 값을 실험 값에서 만들어요 (예: 주석에 적는 초 단위 시간). */
  derive?(values: Values): Values;
}

/** mount()가 받는 것 */
export interface SceneContext {
  stage: Stage;
  /** 처음 실험 값. 그 뒤로는 Rig.setValues()로 받아요. */
  values: Values;
}

/** 3D 부품과 동작을 mount()가 직접 만드는 수업 */
export interface SceneLesson extends LessonBase {
  /** board: 보드만 크게, direct: 보드와 부품을 바로 연결, bench: 보드와 브레드보드 (기본) */
  view?: StageView;
  /** 3D 화면의 부품. 적지 않으면 보드 하나예요. */
  parts?: PartInfo[];
  mount(ctx: SceneContext): Rig;
}

/**
 * 회로를 선언하는 수업이에요. 어떤 장치를 어느 핀에 잇는지만 적으면
 * 3D 부품과 전선, 배선 표가 그 선언에서 만들어지고, program()에는 동작만 적어요.
 */
export interface CircuitLesson<C extends Circuit = Circuit> extends LessonBase {
  circuit: C;
  /** 지원하는 보기. 처음 것이 기본 보기예요. 생략하면 모듈, 브레드보드 순서예요. */
  views?: readonly CircuitView[];
  program(ctx: CircuitContext<C>): Behaviour;
}

export type Lesson = SceneLesson | CircuitLesson;

export function isCircuitLesson(lesson: Lesson): lesson is CircuitLesson {
  return 'circuit' in lesson;
}

/** 회로 수업을 적을 때 써요. 장치 이름과 조작의 타입을 program()까지 이어 줘요. */
export function circuitLesson<C extends Circuit>(lesson: CircuitLesson<C>): CircuitLesson {
  return lesson as unknown as CircuitLesson;
}

/** 수업 묶음: 일차(1일차 …) 또는 이름 붙은 묶음(시작하기) */
export interface Unit {
  id: string;
  /** 일차 번호. 없으면 제목만 보여 줘요. */
  day?: number;
  title: string;
  subtitle?: string;
  lessons: Lesson[];
}

export function defaults(lesson: Lesson): Values {
  return Object.fromEntries(lesson.params.map((p) => [p.key, p.value]));
}

/** view: 지금 회로 보기. 회로를 선언하지 않은 수업은 넘기지 않아요. */
export function isVisible(param: Param, view?: CircuitView): boolean {
  return !param.view || param.view === view;
}
