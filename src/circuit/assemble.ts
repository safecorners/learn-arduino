import * as THREE from 'three';
import type { CircuitLesson, Rig, SceneContext } from '../lessons/types';
import { addFlow } from '../scene/flow';
import { createWire, wireApex } from '../scene/parts';
import { createRuntime, type RuntimeHooks } from './runtime';
import { beadHeading } from './signals';
import type { BoardSide, BuildEnv, Built, CircuitView } from './types';

const MODULE_SLOTS: Record<BoardSide, THREE.Vector3Tuple> = { back: [12, 0, -14], front: [12, 0, 14] };
const STAGGERED_LIFTS = [18, 24, 30, 36];
const MIN_DOT_GAP_MM = 9;
const DOT_STEP_RATIO = 0.13;

export function mountCircuit(lesson: CircuitLesson, view: CircuitView, { stage, values }: SceneContext): Rig {
  const { board, breadboard } = stage;
  const root = new THREE.Group();
  stage.lessonGroup.add(root);

  const hooks: RuntimeHooks = {};
  const runtime = createRuntime(lesson, view, hooks);

  const env: BuildEnv = {
    hole: ({ col, row }) => breadboard.hole(col, row),
    slot: (side) => new THREE.Vector3(...MODULE_SLOTS[side]),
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
    const [device, leadId] = wire.lead.split('.');
    const built = builds.get(device);
    const end = wire.hole ? env.hole(wire.hole) : built?.socket?.(leadId);
    if (!end) throw new Error(`${lesson.id}: ${wire.lead} 선을 꽂을 곳이 없어요.`);
    const from = board.pin(wire.pin);
    const liftForLength = 8 + from.distanceTo(end) * 0.3;
    const lift = Math.min(STAGGERED_LIFTS[i % STAGGERED_LIFTS.length], liftForLength);
    const mesh = createWire(from, end, wire.color, lift);
    wires.set(wire.lead, mesh);
    wireMeshes.push(mesh);
    root.add(mesh);
    return wireApex(from, end, lift);
  });

  spreadCrowdedDots(wireMeshes, wireAnchors);

  hooks.wire = (lead, plugged) => {
    const mesh = wires.get(lead);
    if (mesh) mesh.visible = plugged;
  };
  const showPower = (on: boolean) => board.led('ON').setLevel(on ? 1 : 0);
  hooks.power = showPower;
  runtime.setValues(values);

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
      showPower(true);
    },
  };
}

function spreadCrowdedDots(meshes: THREE.Object3D[], anchors: THREE.Vector3[]): void {
  const done = new Set<number>();
  for (let i = 0; i < anchors.length; i++) {
    if (done.has(i)) continue;
    const crowd = [i];
    for (let j = i + 1; j < anchors.length; j++) {
      if (!done.has(j) && crowd.some((k) => anchors[k].distanceTo(anchors[j]) < MIN_DOT_GAP_MM)) crowd.push(j);
    }
    if (crowd.length < 2) continue;
    crowd.forEach((k, n) => {
      done.add(k);
      const curve = meshes[k].userData.curve as THREE.Curve<THREE.Vector3>;
      anchors[k] = curve.getPointAt(0.5 + (n - (crowd.length - 1) / 2) * DOT_STEP_RATIO);
    });
  }
}
