import type { CircuitLesson, SimIO, Values } from '../lessons/types';
import { SimClock } from '../sim/clock';
import { planWiring, type WirePlan } from './plan';
import { wireSignals, type WireSignal } from './signals';
import type { Circuit, CircuitContext, CircuitView, Device, DeviceEnv, DevicesOf } from './types';

export interface RuntimeHooks {
  wire?(lead: string, plugged: boolean): void;
  power?(on: boolean): void;
}

export interface CircuitRuntime {
  readonly devices: Record<string, Device<unknown>>;
  readonly plan: WirePlan;
  setValues(values: Values): void;
  start(io: SimIO): void;
  update(now: number, dt: number): void;
  stop(): void;
  signals(): WireSignal[];
}

export function createRuntime<C extends Circuit>(
  lesson: CircuitLesson<C>,
  view: CircuitView,
  hooks: RuntimeHooks,
): CircuitRuntime {
  let values: Values = {};
  let io: SimIO | null = null;
  let power = true;
  const pins = new Map<string, number>();
  const hasSketch = lesson.code !== undefined;

  const clock = new SimClock();
  const env: DeviceEnv = {
    pin(name, level) {
      pins.set(name, level);
      io?.pin(name, level);
    },
  };
  const devices = Object.fromEntries(
    Object.entries(lesson.circuit).map(([name, spec]) => [name, spec.create(env)]),
  ) as Record<string, Device<unknown>>;
  const plan = planWiring(lesson.circuit, view);
  const plugged = new Map(plan.wires.map((wire) => [wire.lead, true]));

  const ctx: CircuitContext<C> = {
    get values() {
      return values;
    },
    devices: Object.fromEntries(Object.entries(devices).map(([name, device]) => [name, device.handle])) as DevicesOf<C>,
    clock,
    wire(lead) {
      if (!plugged.has(lead)) throw new Error(`${lesson.id}: ${lead} 선이 없어요.`);
      return {
        setPlugged(next) {
          plugged.set(lead, next);
          hooks.wire?.(lead, next);
        },
      };
    },
    board: {
      setPower(on) {
        power = on;
        hooks.power?.(on);
      },
    },
  };
  const behaviour = lesson.program(ctx);

  return {
    devices,
    plan,
    setValues(next) {
      values = next;
      for (const device of Object.values(devices)) device.setValues?.(next);
      behaviour.setValues?.(next);
    },
    start(simIO) {
      pins.clear();
      io = simIO;
      behaviour.start?.(simIO);
    },
    update(now, dt) {
      if (io) behaviour.update?.(now, dt);
    },
    stop() {
      if (!io) return;
      behaviour.stop?.();
      for (const device of Object.values(devices)) device.reset();
      io = null;
      pins.clear();
    },
    signals() {
      return wireSignals(
        plan.wires.map((wire) => {
          const [device, lead] = wire.lead.split('.');
          return { lead: wire.lead, net: wire.net, plugged: plugged.get(wire.lead) ?? true, flowing: devices[device]?.flowing?.(lead) ?? false };
        }),
        { working: power && (hasSketch ? io !== null : true), pins },
      );
    },
  };
}
