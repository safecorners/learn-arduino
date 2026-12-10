import type * as THREE from 'three';
import type { Behaviour, Circuit, CircuitContext, CircuitView } from '../circuit/types';
import type { Stage, StageView } from '../scene/stage';

export type Value = number | boolean | string;
export type Values = Record<string, Value>;

interface ParamBase {
  key: string;
  label: string;
  /** 다른 파라미터가 특정 값일 때만 보여요. */
  showIf?: { key: string; value: Value };
  /** 이 회로 보기에서만 보여요 (예: 브레드보드 보기의 LED 색). */
  view?: CircuitView;
  /**
   * 이 값을 조작하는 부품의 id (예: 가림판 → sensor). 3D 화면에서 그 부품을 누르면 뜨는 조작 카드에 놓여요.
   * 없으면 스케치를 바꾸는 값이라 수업 패널의 "스케치 값"에 놓여요.
   */
  on?: string;
  /**
   * 이 스케치 값과 짝인 부품의 id (예: 깜빡이는 간격 → lamp). 값은 "스케치 값"에 그대로 있고,
   * 그 부품의 조작 카드에도 같은 조절기가 보여요. 보기에 따라 부품이 달라지면 여럿을 적고, 화면에 있는 첫 부품에 놓여요.
   * on과 함께 적지 않아요.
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
  /** 선택하면 코드 템플릿의 {{key}} 자리에 들어가는 코드 조각 */
  code?: string;
  /** 3D 표시용 색 등 부가 정보 */
  color?: string;
}

export interface ChoiceParam extends ParamBase {
  type: 'choice';
  value: string;
  options: ChoiceOption[];
}

/**
 * 누르고 있는 동안만 참인 값이에요 (버튼). 실험 값 패널에서는 누르는 단추로 보이고,
 * 3D 화면의 부품을 눌러도 같은 값이 바뀌어요. 저장하지 않아서 수업을 다시 열면 떼어진 상태예요.
 */
export interface HoldParam extends ParamBase {
  type: 'hold';
  value: false;
  /** 단추에 적는 글 (예: "누르고 있기") */
  action: string;
  /** 단추 아래의 안내 글 */
  note?: string;
}

export type Param = RangeParam | ToggleParam | ChoiceParam | HoldParam;

/** servo: level은 각도/180이에요 (0~1). */
export type PinMode = 'digital' | 'pwm' | 'analog' | 'servo';

/** 동작 모델(Rig)이 화면에 결과를 내보내는 통로 */
export interface SimIO {
  /** 앱이 알리는 한 줄: 업로드 안내, 그리고 Serial이 없는 스케치의 실행 기록(핀이 바뀐 것) */
  log(line: string): void;
  /** 스케치가 시리얼로 보낸 한 줄 (Serial.println까지 모은 것) */
  serial(line: string): void;
  /** snippet이 들어 있는 nth번째 코드 줄을 강조해요. null이면 강조를 지워요. */
  highlight(snippet: string | null, nth?: number): void;
  pin(name: string, level: number, mode: PinMode): void;
  /** 소리를 켜거나 꺼요 (능동부저). source는 소리를 내는 곳(핀 이름)이에요. */
  tone?(source: string, on: boolean): void;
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
  | 'sensor'
  | 'knob'
  | 'servo'
  | 'button'
  | 'sonar'
  | 'buzzer'
  | 'battery'
  | 'clock'
  | 'breadboard';

/** 부품 커넥터의 핀 순서 (왼쪽 → 오른쪽) */
export interface Connector {
  title: string;
  caption: string;
  pins: { label: string; color: string }[];
}

/** 3D 화면의 부품 하나. 설명 카드와 조작 카드가 이것을 보여 줘요. */
export interface PartInfo {
  id: string;
  name: string;
  icon: IconName;
  /** 설명 카드에 보이는 한두 문장 */
  about: string;
  /** 조작 카드에서 더 보여 주는 글 (꽂는 방법 등) */
  detail?: string;
  /** 보드 위의 한 부분일 때: 설계 파일의 부품 이름 (Board.bounds()에 넘겨요) */
  onBoard?: string[];
  connector?: Connector;
}

/** 수업 하나의 3D 부품과 동작 모델 */
export interface Rig {
  /**
   * 부품 id → 3D 물체. 설명 카드의 점을 찍을 자리와, 눌러서 고를 때 써요.
   * 보드와 브레드보드, 보드 위의 부분(onBoard)은 적지 않아도 돼요.
   */
  parts?: Record<string, THREE.Object3D>;
  /**
   * 부품 id → 딸린 것(자와 책, 가림판, 각도판 자리)까지 모두 담은 3D 물체.
   * 카드가 이 자리를 가리지 않게 비켜요. 없으면 parts의 물체예요.
   */
  spans?: Record<string, THREE.Object3D>;
  /** 배선 카드의 점을 찍을 자리: 전선마다 하나, 배선의 순서대로 */
  wireAnchors?: THREE.Vector3[];
  /** changed: 방금 사용자가 바꾼 파라미터 (기본값으로 되돌릴 때는 없어요) */
  setValues(values: Values, changed?: string): void;
  start(io: SimIO): void;
  update(now: number, dt: number): void;
  /** 실행하지 않는 동안 화면을 그릴 때마다 불려요. 스케치 없이 실험 값으로 움직이는 부품(서보의 팔)이 따라가요. */
  idle?(dt: number): void;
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
  /**
   * 보드 핀이 아닌 곳에서 시작하는 선의 시작점 이름 (예: "+ 레일").
   * 있으면 카드에 보드 핀 대신 이것을 적고, 골라도 보드 핀을 가리키지 않아요.
   */
  source?: string;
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

/**
 * 측정 기록: 스케치가 시리얼로 보낸 값을 상황별로 모으는 표예요.
 * 상황마다 읽은 횟수와 값의 범위(최솟값 ~ 최댓값)를 보여 줘요.
 */
export interface MeasureSpec {
  /** 표의 줄: 상황 */
  rows: { id: string; label: string }[];
  /** 지금 실험 값이 어느 상황인지. 어느 줄에도 넣지 않을 때는 null이에요. */
  row(values: Values): string | null;
  /** 시리얼 한 줄에서 측정값을 꺼내요. 측정값이 아닌 줄은 null이에요. */
  read(line: string): number | null;
  /** 어느 줄에도 넣지 않는 동안 보여 주는 안내 */
  hint: string;
  /** 기준값을 담은 실험 값과, 기준값이 그 사이에 놓여야 하는 두 상황 */
  threshold?: { key: string; between: [string, string] };
}

interface LessonBase {
  id: string;
  title: string;
  /** 주제 꼬리표 (예: "첫 업로드") */
  tag?: string;
  /** 선택 활동이에요. 목록에 "선택"으로 표시하고 진도에는 넣지 않아요. */
  optional?: boolean;
  summary: string;
  /** 백틱(`)으로 감싼 부분은 코드로 보여 줘요. */
  tips: string[];
  checks?: Check[];
  source?: LessonSource;
  params: Param[];
  /** {{key}} 자리표시자가 들어간 아두이노 코드 템플릿. 없으면 스케치 없는 수업이에요. */
  code?: string;
  /** 값이 바뀐 직후에 서로 맞물린 값을 맞춰요 (예: 시작 각도 < 끝 각도). values를 직접 고쳐요. */
  constrain?(values: Values, changed: string): void;
  /** 코드 템플릿에만 쓰는 값을 실험 값에서 만들어요 (예: 주석에 적는 초 단위 시간). */
  derive?(values: Values): Values;
  /** 시리얼로 읽은 값을 상황별로 모으는 측정 기록 표 */
  measure?: MeasureSpec;
}

/** mount()가 받는 것 */
export interface SceneContext {
  stage: Stage;
  /** 처음 실험 값. 그 뒤로는 Rig.setValues()로 받아요. */
  values: Values;
  /** 3D 화면에서 조작한 값을 실험 값에 반영해요. */
  setValue(key: string, value: Value): void;
}

/** 3D 부품과 동작을 mount()가 직접 만드는 수업 */
export interface SceneLesson extends LessonBase {
  /** board: 보드만 크게, direct: 보드와 부품을 바로 연결, bench: 보드와 브레드보드 (기본) */
  view?: StageView;
  wiring?: Wiring;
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

/** 수업 묶음: 일차(1일차 …) 또는 이름 붙은 묶음(더 해 보기) */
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

/** 누르고 있는 동안만 참인 값(HoldParam)의 이름들. 이 값들은 저장하지 않아요. */
export function holdKeys(lesson: Lesson): string[] {
  return lesson.params.filter((p) => p.type === 'hold').map((p) => p.key);
}

/** view: 지금 회로 보기. 회로를 선언하지 않은 수업은 넘기지 않아요. */
export function isVisible(param: Param, values: Values, view?: CircuitView): boolean {
  if (param.view && param.view !== view) return false;
  return !param.showIf || values[param.showIf.key] === param.showIf.value;
}

export function formatValue(param: Param, value: Value): string {
  if (param.type === 'toggle' || param.type === 'hold') return value ? 'true' : 'false';
  if (param.type === 'choice') return param.options.find((o) => o.value === value)?.label ?? String(value);
  return String(value);
}
