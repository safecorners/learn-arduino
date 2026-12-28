import type * as THREE from 'three';
import type { IconName, SimIO, Values } from '../lessons/types';
import type { Hole } from '../scene/grid';
import type { SimClock } from '../sim/clock';
import type { SignalWireColor } from './colors';

export type CircuitView = 'module' | 'breadboard';
export const CIRCUIT_VIEWS: readonly CircuitView[] = ['module', 'breadboard'];

export type Net = 'GND' | '5V' | `D${number}` | `A${number}`;

export interface Lead {
  id: string;
  net: Net;
  to: string;
  note: string;
  color?: SignalWireColor;
  hole?: Hole;
}

export interface Leg {
  part: string;
  holes: Hole[];
}

export interface Footprint {
  leads: Lead[];
  legs: Leg[];
  intro: string;
  card?: { name: string; icon: IconName; about: string };
}

export interface DeviceEnv {
  pin: SimIO['pin'];
}

export type BoardSide = 'back' | 'front';

export interface BuildEnv {
  hole(hole: Hole): THREE.Vector3;
  slot(side: BoardSide): THREE.Vector3;
}

export interface Built {
  object: THREE.Object3D;
  socket?(leadId: string): THREE.Vector3;
}

export interface Device<H> {
  handle: H;
  reset(): void;
  setValues?(values: Values): void;
  build(view: CircuitView, env: BuildEnv): Built | null;
  flowing?(leadId: string): boolean;
}

export interface DeviceSpec<H = unknown> {
  footprint(view: CircuitView): Footprint;
  create(env: DeviceEnv): Device<H>;
}

export type Circuit = Record<string, DeviceSpec>;
export type DevicesOf<C extends Circuit> = { [K in keyof C]: C[K] extends DeviceSpec<infer H> ? H : never };

export type DeviceLead = `${string}.${string}`;

export interface WireHandle {
  setPlugged(plugged: boolean): void;
}

export interface CircuitContext<C extends Circuit = Circuit> {
  readonly values: Values;
  readonly devices: DevicesOf<C>;
  readonly clock: SimClock;
  wire(lead: DeviceLead): WireHandle;
  board: {
    setPower(on: boolean): void;
  };
}

export interface Behaviour {
  setValues?(values: Values): void;
  start?(io: SimIO): void;
  update?(now: number, dt: number): void;
  stop?(): void;
}
