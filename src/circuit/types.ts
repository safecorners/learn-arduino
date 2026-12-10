import type * as THREE from 'three';
import type { IconName, PinMode, SimIO, Value, Values } from '../lessons/types';
import type { Hole } from '../scene/grid';
import type { Draggable } from '../scene/pointer';
import type { SimClock } from '../sim/clock';
import type { WireColor } from './colors';

/**
 * 한 회로를 보여 주는 두 가지 방법이에요.
 * module: 수업 키트의 모듈을 점퍼선으로 보드에 바로 이어요.
 * breadboard: 낱개 부품을 브레드보드에 꽂아 같은 회로를 꾸며요.
 */
export type CircuitView = 'module' | 'breadboard';
/** 화면에 보여 주는 순서 */
export const CIRCUIT_VIEWS: readonly CircuitView[] = ['module', 'breadboard'];

/**
 * 보드 쪽 연결점: 전원(5V, GND) 또는 신호 핀(D13, A0 …). GND는 실제로 어느 GND 핀을 쓸지 배선 계획이 골라요.
 * BAT는 보드 핀이 아니라 건전지 팩의 +예요. 레일에서 시작하는 선(Lead.from)에만 써요.
 */
export type Net = 'GND' | '5V' | 'BAT' | `D${number}` | `A${number}`;

/** 보드로 가는 점퍼선 한 가닥 */
export interface Lead {
  /** 장치 안에서의 이름 (예: r, gnd). 두 보기에서 같은 이름을 써요. */
  id: string;
  net: Net;
  /** 배선 카드의 "연결할 곳" */
  to: string;
  /** 이 선이 하는 일 */
  note: string;
  /** 신호선의 색. 5V와 GND는 정해진 색(빨강, 검정)을 써요. */
  color?: WireColor;
  /** 브레드보드 보기: 점퍼선을 꽂는 구멍 */
  hole?: Hole;
  /**
   * 보드 핀이 아니라 브레드보드의 구멍(전원 레일 등)에서 시작하는 선이에요.
   * 보드 핀을 차지하지 않고, net은 선의 색과 뜻(5V, GND)만 정해요.
   */
  from?: Hole;
}

/** 브레드보드에 꽂는 낱개 부품 하나와 그 다리가 들어가는 구멍들 */
export interface Leg {
  part: string;
  holes: Hole[];
  /**
   * 구멍은 차지하지만 회로에는 쓰지 않는 다리 (예: 택트 스위치의 나머지 두 다리).
   * 다른 것과 구멍이 겹치는지만 검사하고, 어디에도 이어지지 않아도 잘못으로 치지 않아요.
   */
  spare?: Hole[];
}

/** 한 보기에서 장치가 차지하는 자리. 3D 없이 계산하는 순수 데이터예요. */
export interface Footprint {
  leads: Lead[];
  legs: Leg[];
  /** 꽂는 방법을 알려 주는 글. 배선 안내와 부품의 조작 카드에 나와요. 이 보기에 부품이 없으면 비워 둬요. */
  intro: string;
  /** 이 보기에서 부품의 이름과 한두 문장 설명. 설명 카드에 나와요. 이 보기에 부품이 없으면 적지 않아요. */
  card?: { name: string; icon: IconName; about: string };
  /**
   * GND 선을 보드의 어느 쪽 GND 핀부터 꽂을지예요. 적지 않으면 배선 계획이 골라요
   * (디지털 핀을 쓰는 장치는 디지털 핀 줄, 아니면 전원 핀 줄).
   */
  ground?: 'digital' | 'power';
  /**
   * 이 장치의 선이 다른 부품에 꽂힐 때 그 부품의 id (예: 전원 레일 → breadboard).
   * 적으면 이 장치는 카드가 없고, 선은 그 부품의 조작 카드에 나와요.
   */
  partOf?: string;
  /**
   * 브레드보드에 꽂지 않는 부품이에요 (서보, 건전지 팩). 두 보기에서 같은 자리에 놓이고,
   * 선은 브레드보드 보기에서도 구멍이 아니라 부품의 단자에 꽂혀요.
   */
  standalone?: boolean;
}

/** 장치가 바깥에 알리는 통로 */
export interface DeviceEnv {
  /** 이 장치가 놓인 회로 보기. 보기마다 부품이 달라서 동작이 다를 수 있어요 (모듈과 낱개 부저). */
  readonly view: CircuitView;
  /** 핀 상태가 바뀌었어요. 스케치가 실행 중일 때만 화면에 나와요. */
  pin(name: string, level: number, mode: PinMode): void;
  /** 스케치가 보는 지금 시각(ms). millis()와 같은 시계예요. */
  now(): number;
  /** 화면이 그린 데까지 흐른 시각(ms). 사용자가 방금 한 조작은 이 시각에 일어난 것으로 쳐요. */
  frame(): number;
  /** 소리를 켜거나 꺼요. source: 소리를 내는 곳 (장치의 핀 이름). 스케치가 실행 중일 때만 들려요. */
  tone(source: string, on: boolean): void;
}

/** 모듈 보기에서 모듈을 놓는 자리: 보드 뒤쪽(디지털 핀 쪽) 옆, 앞쪽(전원 핀 쪽) 옆 */
export type Lane = 'back' | 'front';

export interface BuildEnv {
  /** 브레드보드 구멍 윗면의 월드 좌표 */
  hole(hole: Hole): THREE.Vector3;
  /** 모듈을 놓을 자리(모듈 머리핀의 가운데)의 월드 좌표 */
  slot(lane: Lane): THREE.Vector3;
  /** 3D 화면에서 끌 수 있는 부품을 등록해요. */
  draggable(item: Draggable): void;
  /** 3D 화면에서 조작한 값을 실험 값에 반영해요. 바뀐 값은 setValues()로 돌아와요. */
  setValue(key: string, value: Value): void;
  /** 윤곽선 없이 맨 위에 덮어 그리는 표시(빛줄기 등)를 올려요. */
  overlay(object: THREE.Object3D): void;
}

export interface Built {
  object: THREE.Object3D;
  /** 설명 카드가 가리키는 몸통. 가림판처럼 움직이는 것을 뺀 부분이에요. 없으면 object 전체예요. */
  body?: THREE.Object3D;
  /** 모듈 보기: 점퍼선이 꽂히는 단자 윗면의 월드 좌표 */
  socket?(leadId: string): THREE.Vector3;
  /** 단자에 꽂힌 커넥터가 서는 방향. 없으면 위예요 (누운 핀에는 옆으로 꽂아요). */
  socketDir?(leadId: string): THREE.Vector3;
  /** 스케치가 실행되는 동안 화면을 그릴 때마다 불려요 (초음파, 소리 물결처럼 움직이는 표시). dt: 흐른 시간(ms) */
  tick?(dt: number): void;
  /** 실행하지 않는 동안에도 tick을 불러요. 스케치 없는 수업에서 실험 값이 보낸 각도로 서보의 팔이 가요. */
  idle?: boolean;
}

/** 수업 하나에 놓인 장치. 3D 부품 없이도 동작해서 테스트할 수 있어요. */
export interface Device<H> {
  /** 수업 동작이 쓰는 조작 (예: led.set(true)) */
  handle: H;
  /** 스케치가 실행을 시작할 때 불려요 (예: 접점 튐의 순서를 처음으로 되돌려요). */
  start?(): void;
  /** 스케치가 멈추면 처음 상태로 돌아가요. */
  reset(): void;
  /** 실험 값이 바뀌면 불려요 (예: LED 색). */
  setValues?(values: Values): void;
  /** 3D 부품을 만들어요 (브라우저에서만). 이 보기에 부품이 없으면 null이에요. 만든 뒤에는 handle이 부품도 함께 움직여요. */
  build(view: CircuitView, env: BuildEnv): Built | null;
}

/** 수업의 회로에 적는 장치 선언 */
export interface DeviceSpec<H = unknown> {
  footprint(view: CircuitView): Footprint;
  /** 소리를 내는 장치예요. 이 장치가 있는 수업은 3D 화면의 도구 막대에 소리 단추가 보여요. */
  sound?: boolean;
  /** 3D 화면 위에 붙이는 판. state-diagram: 상태 전이도 (9일차) */
  panel?: 'state-diagram';
  create(env: DeviceEnv): Device<H>;
}

/** 수업의 회로: 이름 → 장치 */
export type Circuit = Record<string, DeviceSpec>;
export type DevicesOf<C extends Circuit> = { [K in keyof C]: C[K] extends DeviceSpec<infer H> ? H : never };

/** 점퍼선 한 가닥. 뽑으면 3D 화면에서 사라져요. */
export interface WireHandle {
  setPlugged(plugged: boolean): void;
}

/** 수업 동작(program)이 받는 것 */
export interface CircuitContext<C extends Circuit = Circuit> {
  /** 지금 실험 값. 읽을 때마다 최신 값이에요. */
  readonly values: Values;
  /** 3D 화면에서 조작한 값을 실험 값에 반영해요. */
  setValue(key: string, value: Value): void;
  readonly devices: DevicesOf<C>;
  readonly view: CircuitView;
  readonly clock: SimClock;
  /** lead: "장치 이름.선 이름" (예: lamp.gnd) */
  wire(lead: string): WireHandle;
  board: {
    /** 보드의 USB 전원. 꺼지면 전원 LED도 꺼져요. */
    setPower(on: boolean): void;
  };
}

/** 수업의 동작. 스케치를 옮겨 쓴 수업은 createProgram()이 만들어 줘요. */
export interface Behaviour {
  /** 처음 한 번, 그리고 실험 값이 바뀔 때마다 불려요. */
  setValues?(values: Values, changed?: string): void;
  start?(io: SimIO): void;
  update?(now: number, dt: number): void;
  stop?(): void;
}
