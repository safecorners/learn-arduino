import type { CircuitLesson, SimIO, Value, Values } from '../lessons/types';
import { SimClock } from '../sim/clock';
import { planWiring, type WirePlan } from './plan';
import type { Circuit, CircuitContext, CircuitView, Device, DeviceEnv, DevicesOf } from './types';

/** 회로가 바깥(실험 값, 3D 장면)에 알리는 통로. wire와 power는 3D 장면을 만든 뒤에 이어도 돼요. */
export interface RuntimeHooks {
  /** 3D 화면에서 조작한 값을 실험 값에 반영해요. */
  setValue(key: string, value: Value): void;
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
  setValues(values: Values, changed?: string): void;
  start(io: SimIO): void;
  update(now: number, dt: number): void;
  stop(): void;
}

/** 회로 수업의 장치를 만들고 수업의 동작(program)과 이어요. */
export function createRuntime<C extends Circuit>(
  lesson: CircuitLesson<C>,
  view: CircuitView,
  hooks: RuntimeHooks,
): CircuitRuntime {
  let values: Values = {};
  let io: SimIO | null = null;

  const clock = new SimClock();
  const env: DeviceEnv = {
    view,
    // 핀 상태는 스케치가 실행 중일 때만 화면에 나와요.
    pin: (name, level, mode) => io?.pin(name, level, mode),
    now: () => clock.now,
    frame: () => clock.frame,
    tone: (source, on) => io?.tone?.(source, on),
  };
  const devices = Object.fromEntries(
    Object.entries(lesson.circuit).map(([name, spec]) => [name, spec.create(env)]),
  ) as Record<string, Device<unknown>>;
  const plan = planWiring(lesson.circuit, view);
  const leads = new Set(plan.wires.map((wire) => wire.lead));

  const ctx: CircuitContext<C> = {
    get values() {
      return values;
    },
    setValue: (key, value) => hooks.setValue(key, value),
    devices: Object.fromEntries(Object.entries(devices).map(([name, device]) => [name, device.handle])) as DevicesOf<C>,
    view,
    clock,
    wire(lead) {
      if (!leads.has(lead)) throw new Error(`${lesson.id}: ${lead} 선이 없어요.`);
      return { setPlugged: (plugged) => hooks.wire?.(lead, plugged) };
    },
    board: { setPower: (on) => hooks.power?.(on) },
  };
  const behaviour = lesson.program(ctx);

  return {
    devices,
    plan,
    setValues(next, changed) {
      values = next;
      for (const device of Object.values(devices)) device.setValues?.(next);
      behaviour.setValues?.(next, changed);
    },
    start(simIO) {
      io = simIO;
      for (const device of Object.values(devices)) device.start?.();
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
    },
  };
}
