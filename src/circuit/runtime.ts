import type { CircuitLesson, SimIO, Values } from '../lessons/types';
import { SimClock } from '../sim/clock';
import { planWiring, type WirePlan } from './plan';
import { wireSignals, type WireSignal } from './signals';
import type { Circuit, CircuitContext, CircuitView, Device, DeviceEnv, DevicesOf } from './types';

/** 회로가 바깥(3D 장면)에 알리는 통로. 3D 장면을 만든 뒤에 이어도 돼요. */
export interface RuntimeHooks {
  /** 점퍼선을 꽂거나 뽑았어요. */
  wire?(lead: string, plugged: boolean): void;
  /** 보드의 USB 전원을 켜거나 껐어요. */
  power?(on: boolean): void;
}

/** 수업 하나의 회로와 동작. 3D 부품 없이도 돌아가요. */
export interface CircuitRuntime {
  readonly devices: Record<string, Device<unknown>>;
  /** 이 보기의 점퍼선 */
  readonly plan: WirePlan;
  /** 만든 직후에 한 번, 그리고 실험 값이 바뀔 때마다 불러요. */
  setValues(values: Values): void;
  start(io: SimIO): void;
  update(now: number, dt: number): void;
  stop(): void;
  /** 점퍼선마다 지금의 꼬리표, 흐름, 방향. plan.wires와 같은 차례예요. */
  signals(): WireSignal[];
}

/** 회로 수업의 장치를 만들고 수업의 동작(program)과 이어요. */
export function createRuntime<C extends Circuit>(
  lesson: CircuitLesson<C>,
  view: CircuitView,
  hooks: RuntimeHooks,
): CircuitRuntime {
  let values: Values = {};
  let io: SimIO | null = null;
  /** 보드의 USB 전원. 수업이 끄지 않으면 켜져 있어요. */
  let power = true;
  /** 신호 핀이 내보내는 값. 실행할 때마다 처음부터 적어요. */
  const pins = new Map<string, number>();
  const hasSketch = lesson.code !== undefined;

  const clock = new SimClock();
  const env: DeviceEnv = {
    // 핀 상태는 스케치가 실행 중일 때만 화면에 나와요.
    pin(name, level) {
      pins.set(name, level);
      io?.pin(name, level);
    },
  };
  const devices = Object.fromEntries(
    Object.entries(lesson.circuit).map(([name, spec]) => [name, spec.create(env)]),
  ) as Record<string, Device<unknown>>;
  const plan = planWiring(lesson.circuit, view);
  /** 점퍼선 → 꽂혀 있는지. 처음에는 모두 꽂혀 있어요. */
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
        // 스케치가 있는 수업은 실행 중일 때만 보드가 일해요. 없는 수업은 전원만 켜져 있으면 돼요.
        { working: power && (hasSketch ? io !== null : true), pins },
      );
    },
  };
}
