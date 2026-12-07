import type { Stage, StageView } from '../scene/stage';

export type Value = number | boolean | string;
export type Values = Record<string, Value>;

interface ParamBase {
  key: string;
  label: string;
  /** 다른 파라미터가 특정 값일 때만 보여요. */
  showIf?: { key: string; value: Value };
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

export type Param = RangeParam | ToggleParam | ChoiceParam;

/** servo: level은 각도/180이에요 (0~1). */
export type PinMode = 'digital' | 'pwm' | 'analog' | 'servo';

/** 동작 모델(Rig)이 화면에 결과를 내보내는 통로 */
export interface SimIO {
  log(line: string): void;
  /** snippet이 들어 있는 nth번째 코드 줄을 강조해요. null이면 강조를 지워요. */
  highlight(snippet: string | null, nth?: number): void;
  pin(name: string, level: number, mode: PinMode): void;
}

/** 수업 하나의 3D 부품과 동작 모델 */
export interface Rig {
  /** changed: 방금 사용자가 바꾼 파라미터 (기본값으로 되돌릴 때는 없어요) */
  setValues(values: Values, changed?: string): void;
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
}

/** 수업의 배선 정보(핀 배치) */
export interface Wiring {
  intro: string;
  wires: WireInfo[];
  /** 부품 커넥터의 핀 순서 (왼쪽 → 오른쪽) */
  connector?: { title: string; caption: string; pins: { label: string; color: string }[] };
}

export interface Lesson {
  id: string;
  title: string;
  /** board: 보드만 크게, direct: 보드와 부품을 바로 연결, bench: 보드와 브레드보드 (기본) */
  view?: StageView;
  summary: string;
  /** 백틱(`)으로 감싼 부분은 코드로 보여 줘요. */
  tips: string[];
  params: Param[];
  /** {{key}} 자리표시자가 들어간 아두이노 코드 템플릿 */
  code: string;
  wiring?: Wiring;
  /** 값이 바뀐 직후에 서로 맞물린 값을 맞춰요 (예: 시작 각도 < 끝 각도). values를 직접 고쳐요. */
  constrain?(values: Values, changed: string): void;
  mount(stage: Stage, values: Values): Rig;
}

export function defaults(lesson: Lesson): Values {
  return Object.fromEntries(lesson.params.map((p) => [p.key, p.value]));
}

export function isVisible(param: Param, values: Values): boolean {
  return !param.showIf || values[param.showIf.key] === param.showIf.value;
}

export function formatValue(param: Param, value: Value): string {
  if (param.type === 'toggle') return value ? 'true' : 'false';
  if (param.type === 'choice') return param.options.find((o) => o.value === value)?.label ?? String(value);
  return String(value);
}
