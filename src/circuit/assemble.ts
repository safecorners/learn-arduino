import * as THREE from 'three';
import type { CircuitLesson, Rig, SceneContext } from '../lessons/types';
import { createWire, wireApex } from '../scene/parts';
import { createRuntime, type RuntimeHooks } from './runtime';
import type { BuildEnv, Built, CircuitView, Lane } from './types';

/** 모듈 보기에서 모듈의 머리핀이 놓이는 자리 (보드 오른쪽 옆) */
const SLOTS: Record<Lane, THREE.Vector3Tuple> = { back: [12, 0, -14], front: [12, 0, 14] };
/** 점퍼선이 겹쳐 보이지 않게 높이를 조금씩 달리해요. */
/** 레일에 꽂힌 점퍼선 끝에서 점을 찍는 높이 (점퍼선 머리쯤) */
const RAIL_DOT = 7;
const LIFTS = [18, 24, 30, 36];
/** 점퍼선의 점이 이만큼보다 가까우면 선을 따라 벌려 놓아요. */
const DOT_CLOSE = 9;
/** 벌려 놓을 때 이웃한 점 사이의 간격 (선 길이에 대한 비율) */
const DOT_STEP = 0.13;

/**
 * 회로 수업을 3D 장면에 올려요: 선언한 장치의 부품을 만들고, 배선 계획대로 점퍼선을 꽂아요.
 * 배선 카드와 같은 계획(planWiring)을 쓰기 때문에 3D 전선과 카드가 어긋나지 않아요.
 */
export function mountCircuit(lesson: CircuitLesson, view: CircuitView, { stage, values, setValue }: SceneContext): Rig {
  const { board, breadboard } = stage;
  const root = new THREE.Group();
  stage.lessonGroup.add(root);

  const hooks: RuntimeHooks = { setValue };
  const runtime = createRuntime(lesson, view, hooks);

  const env: BuildEnv = {
    hole: ({ col, row }) => breadboard.hole(col, row),
    slot: (lane) => new THREE.Vector3(...SLOTS[lane]),
    draggable: (item) => stage.pointer.add(item),
    setValue,
    overlay: (object) => stage.overlay.add(object),
  };
  const builds = new Map<string, Built>();
  const parts: Record<string, THREE.Object3D> = {};
  const spans: Record<string, THREE.Object3D> = {};
  for (const [name, device] of Object.entries(runtime.devices)) {
    const built = device.build(view, env);
    if (!built) continue;
    root.add(built.object);
    parts[name] = built.body ?? built.object;
    spans[name] = built.object;
    builds.set(name, built);
  }

  const wires = new Map<string, THREE.Group>();
  const wireAnchors = runtime.plan.wires.map((wire, i) => {
    const [device, lead] = wire.lead.split('.');
    const built = builds.get(device);
    const end = wire.hole ? env.hole(wire.hole) : built?.socket?.(lead);
    if (!end) throw new Error(`${lesson.id}: ${wire.lead} 선을 꽂을 곳이 없어요.`);
    // 레일에서 나눠 받는 선은 보드 핀이 아니라 그 구멍에서 시작해요.
    const from = wire.from ? env.hole(wire.from) : board.pin(wire.pin);
    // 짧은 선은 낮게 휘어요. 높이 솟으면 어디에 꽂히는지 따라가기 어려워요.
    const lift = Math.min(LIFTS[i % LIFTS.length], 8 + from.distanceTo(end) * 0.3);
    const dir = wire.hole ? undefined : built?.socketDir?.(lead);
    const mesh = createWire(from, end, wire.color, lift, dir);
    wires.set(wire.lead, mesh);
    root.add(mesh);
    // 레일에서 시작하는 선은 레일에 꽂힌 끝에 점을 찍어요. 어느 레일의 어디에 꽂는지가 보이고,
    // 나란히 가는 짧은 선(건전지 팩의 +와 −)의 점이 한자리에 겹치지 않아요.
    return wire.from ? from.clone().add(new THREE.Vector3(0, RAIL_DOT, 0)) : wireApex(from, end, lift);
  });

  spreadDots(runtime.plan.wires.map((wire) => (wire.from ? undefined : wires.get(wire.lead))), wireAnchors);

  hooks.wire = (lead, plugged) => {
    const mesh = wires.get(lead);
    if (mesh) mesh.visible = plugged;
  };
  hooks.power = (on) => board.led('ON').setLevel(on ? 1 : 0);
  runtime.setValues(values);

  return {
    parts,
    spans,
    wireAnchors,
    setValues: runtime.setValues,
    start: runtime.start,
    update(now, dt) {
      runtime.update(now, dt);
      for (const built of builds.values()) built.tick?.(dt);
    },
    idle(dt) {
      for (const built of builds.values()) if (built.idle) built.tick?.(dt);
    },
    stop: runtime.stop,
    dispose() {
      runtime.stop();
      // 다음 수업에서는 보드에 다시 전원이 들어와 있어요.
      board.led('ON').setLevel(1);
    },
  };
}

/**
 * 나란히 가는 점퍼선(이웃한 핀에서 이웃한 핀으로)은 가장 높은 점이 거의 한자리에 모여요.
 * 그러면 배선 카드의 점이 겹쳐 어느 선을 가리키는지 알 수 없어요. 모인 점은 저마다의 선을 따라 앞뒤로 벌려요.
 */
function spreadDots(meshes: (THREE.Object3D | undefined)[], anchors: THREE.Vector3[]): void {
  const done = new Set<number>();
  for (let i = 0; i < anchors.length; i++) {
    if (done.has(i) || !meshes[i]) continue;
    const group = [i];
    for (let j = i + 1; j < anchors.length; j++) {
      if (!done.has(j) && meshes[j] && group.some((k) => anchors[k].distanceTo(anchors[j]) < DOT_CLOSE)) group.push(j);
    }
    if (group.length < 2) continue;
    group.forEach((k, n) => {
      done.add(k);
      const curve = meshes[k]?.userData.curve as THREE.Curve<THREE.Vector3> | undefined;
      if (curve) anchors[k] = curve.getPointAt(0.5 + (n - (group.length - 1) / 2) * DOT_STEP);
    });
  }
}
