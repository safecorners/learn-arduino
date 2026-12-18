import * as THREE from 'three';
import type { CircuitLesson, Rig, SceneContext } from '../lessons/types';
import { addFlow } from '../scene/flow';
import { createWire, wireApex } from '../scene/parts';
import { createRuntime, type RuntimeHooks } from './runtime';
import { beadHeading } from './signals';
import type { BuildEnv, Built, CircuitView, Lane } from './types';

/** 모듈 보기에서 모듈의 머리핀이 놓이는 자리 (보드 오른쪽 옆) */
const SLOTS: Record<Lane, THREE.Vector3Tuple> = { back: [12, 0, -14], front: [12, 0, 14] };
/** 점퍼선이 겹쳐 보이지 않게 높이를 조금씩 달리해요. */
const LIFTS = [18, 24, 30, 36];
/** 점퍼선의 점이 이만큼보다 가까우면 선을 따라 벌려 놓아요. */
const DOT_CLOSE = 9;
/** 벌려 놓을 때 이웃한 점 사이의 간격 (선 길이에 대한 비율) */
const DOT_STEP = 0.13;

/**
 * 회로 수업을 3D 장면에 올려요: 선언한 장치의 부품을 만들고, 배선 계획대로 점퍼선을 꽂아요.
 * 배선 카드와 같은 계획(planWiring)을 쓰기 때문에 3D 전선과 카드가 어긋나지 않아요.
 */
export function mountCircuit(lesson: CircuitLesson, view: CircuitView, { stage, values }: SceneContext): Rig {
  const { board, breadboard } = stage;
  const root = new THREE.Group();
  stage.lessonGroup.add(root);

  const hooks: RuntimeHooks = {};
  const runtime = createRuntime(lesson, view, hooks);

  const env: BuildEnv = {
    hole: ({ col, row }) => breadboard.hole(col, row),
    slot: (lane) => new THREE.Vector3(...SLOTS[lane]),
  };
  const builds = new Map<string, Built>();
  const parts: Record<string, THREE.Object3D> = {};
  for (const [name, device] of Object.entries(runtime.devices)) {
    const built = device.build(view, env);
    if (!built) continue;
    root.add(built.object);
    parts[name] = built.object;
    builds.set(name, built);
  }

  const wires = new Map<string, THREE.Group>();
  const wireMeshes: THREE.Group[] = [];
  const wireAnchors = runtime.plan.wires.map((wire, i) => {
    const [device, lead] = wire.lead.split('.');
    const built = builds.get(device);
    const end = wire.hole ? env.hole(wire.hole) : built?.socket?.(lead);
    if (!end) throw new Error(`${lesson.id}: ${wire.lead} 선을 꽂을 곳이 없어요.`);
    const from = board.pin(wire.pin);
    // 짧은 선은 낮게 휘어요. 높이 솟으면 어디에 꽂히는지 따라가기 어려워요.
    const lift = Math.min(LIFTS[i % LIFTS.length], 8 + from.distanceTo(end) * 0.3);
    const mesh = createWire(from, end, wire.color, lift);
    wires.set(wire.lead, mesh);
    wireMeshes.push(mesh);
    root.add(mesh);
    return wireApex(from, end, lift);
  });

  spreadDots(wireMeshes, wireAnchors);

  hooks.wire = (lead, plugged) => {
    const mesh = wires.get(lead);
    if (mesh) mesh.visible = plugged;
  };
  hooks.power = (on) => board.led('ON').setLevel(on ? 1 : 0);
  runtime.setValues(values);

  // 전류가 흐르는 선 위로 구슬이 움직여요. 스케치를 실행하지 않아도(스케치 없는 수업) 화면을 그릴 때마다 움직여요.
  // 점퍼선이 없는 보기(모듈만 꽂는 보기)에서는 프레임마다 할 일이 없어서 듣지 않아요.
  const beads = wireMeshes.map(addFlow);
  let flowShown = true;
  const calm = typeof window === 'undefined' ? null : window.matchMedia('(prefers-reduced-motion: reduce)');
  const stopBeads = beads.length
    ? stage.onFrame((dt) => {
        const signals = runtime.signals();
        beads.forEach((bead, i) => bead.step(dt, beadHeading(signals[i], flowShown), Boolean(calm?.matches)));
      })
    : () => {};

  return {
    parts,
    wireAnchors,
    wires: wireMeshes,
    wirePaths: wireMeshes.map((mesh) => mesh.userData.curve as THREE.Curve<THREE.Vector3>),
    signals: runtime.signals,
    setFlow(on) {
      flowShown = on;
    },
    setValues: runtime.setValues,
    start: runtime.start,
    update: runtime.update,
    stop: runtime.stop,
    dispose() {
      stopBeads();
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
function spreadDots(meshes: THREE.Object3D[], anchors: THREE.Vector3[]): void {
  const done = new Set<number>();
  for (let i = 0; i < anchors.length; i++) {
    if (done.has(i)) continue;
    const group = [i];
    for (let j = i + 1; j < anchors.length; j++) {
      if (!done.has(j) && group.some((k) => anchors[k].distanceTo(anchors[j]) < DOT_CLOSE)) group.push(j);
    }
    if (group.length < 2) continue;
    group.forEach((k, n) => {
      done.add(k);
      const curve = meshes[k].userData.curve as THREE.Curve<THREE.Vector3>;
      anchors[k] = curve.getPointAt(0.5 + (n - (group.length - 1) / 2) * DOT_STEP);
    });
  }
}
