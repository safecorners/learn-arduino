import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createBoard, type Board } from './board';
import { createCallout, createFrame } from './callout';
import {
  beforeNote,
  ease,
  fitScale,
  fitZoom,
  insetShift,
  isSameDirection,
  isSameZoom,
  liftUntil,
  ndcToScreen,
  orbitY,
  steerZoom,
  zoomRange,
  type View,
} from './camera';
import { FX_LAYER, OutlinePass, type Backdrop } from './outlinePass';
import { createBreadboard, type Breadboard } from './parts';
import { isShown, Pointer } from './pointer';

const CLOSEST = { bench: 0.13, board: 0.15, direct: 0.13 } as const;
export type StageView = keyof typeof CLOSEST;
const PAPER: Backdrop = { center: '#fbf6ea', edge: '#ece2cd', grid: '#d5c7a9' };
const INK = '#241d15';
const HOME_DIRECTION = new THREE.Vector3(0.62, 0.95, 1).normalize();
const HOME_RIGHT = new THREE.Vector3(0, 1, 0).cross(HOME_DIRECTION).normalize();
const HOME_UP = HOME_DIRECTION.clone().cross(HOME_RIGHT).normalize();
const CAMERA_DISTANCE = 800;
const FLIGHT_MS = 420;

const STEER = { pan: 0.55, turn: Math.PI / 2, zoom: 2 } as const;

export interface Steer {
  x: number;
  y: number;
  turn: number;
  zoom: number;
}

export interface Inset {
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
}
const SIDES = ['left', 'right', 'top', 'bottom'] as const;

const SKIN = 0.2;

const STILL = 0.05;

const NO_INSET: Required<Inset> = { left: 0, right: 0, top: 0, bottom: 0 };

interface Pose extends View<THREE.Vector3> {
  target: THREE.Vector3;
}

export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 3000);
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;
  readonly board: Board;
  readonly breadboard: Breadboard;
  readonly lessonGroup = new THREE.Group();
  readonly pointer: Pointer;
  private readonly overlayScene = new THREE.Scene();
  private readonly pinMarker = createCallout('#086b69', 20);
  private readonly partMarker = createFrame('#086b69', 19);
  private readonly boardMarker = createFrame('#086b69', 19, true);

  private readonly outline: OutlinePass;
  private readonly resizeObserver: ResizeObserver;
  private onTick: ((now: number, dt: number) => void) | null = null;
  private readonly frameListeners = new Set<(dt: number) => void>();
  private last = performance.now();
  private width = 1;
  private height = 1;
  private view: StageView = 'bench';
  private flight: { from: Pose; to: Pose; start: number } | null = null;
  private halted: { at: Pose; to: Pose } | null = null;
  private note: { from: View<THREE.Vector3>; to: View<THREE.Vector3> } | null = null;
  private steering: Steer | null = null;
  private readonly inset = { left: 0, right: 0, top: 0, bottom: 0 };
  private readonly insetGoal = { left: 0, right: 0, top: 0, bottom: 0 };
  private readonly content = { centre: new THREE.Vector3(0, 4, 0), width: 175, height: 110 };
  private readonly projected = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.outline = new OutlinePass(this.renderer, { lineColor: INK, background: PAPER });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.75;
    pmrem.dispose();

    this.pointer = new Pointer(canvas, this.camera);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.minZoom = 0.6;
    this.controls.maxZoom = 5;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.zoomToCursor = true;
    this.controls.addEventListener('start', () => {
      if (this.flight) this.halted = { at: this.pose(), to: this.flight.to };
      this.flight = null;
    });

    this.scene.add(new THREE.HemisphereLight(0xfffdf8, 0xd6c8b0, 0.9));
    const key = new THREE.DirectionalLight(0xfff6ea, 2.4);
    key.position.set(-90, 200, 120);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 6;
    key.shadow.blurSamples = 16;
    key.shadow.bias = -0.0004;
    Object.assign(key.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 600 });
    const fill = new THREE.DirectionalLight(0xe8ecf4, 0.7);
    fill.position.set(160, 90, -60);
    this.scene.add(key, fill);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.ShadowMaterial({ color: 0x4a3620, opacity: 0.2 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.layers.set(FX_LAYER);
    this.scene.add(ground);

    this.board = createBoard();
    this.board.group.position.set(-40, 0, 0);
    this.breadboard = createBreadboard();
    this.breadboard.group.position.set(44, 0, 0);
    this.scene.add(this.board.group, this.breadboard.group, this.lessonGroup);
    this.pinMarker.group.visible = false;
    this.partMarker.group.visible = false;
    this.boardMarker.group.visible = false;
    this.scene.add(this.boardMarker.group);
    this.overlayScene.add(this.partMarker.group, this.pinMarker.group);
    this.scene.updateMatrixWorld(true);

    const host = canvas.parentElement ?? canvas;
    this.resizeObserver = new ResizeObserver(() => this.resize(host));
    this.resizeObserver.observe(host);
    this.resize(host);
    this.fit();
    this.resetView();

    this.renderer.setAnimationLoop((now) => this.frame(now));
  }

  setTick(fn: ((now: number, dt: number) => void) | null): void {
    this.onTick = fn;
  }

  onFrame(listener: (dt: number) => void): () => void {
    this.frameListeners.add(listener);
    return () => {
      this.frameListeners.delete(listener);
    };
  }

  get size(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  toScreen(point: THREE.Vector3): { x: number; y: number } {
    const p = this.projected.copy(point).project(this.camera);
    return ndcToScreen(p.x, p.y, this.width, this.height);
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.onTick = null;
    this.frameListeners.clear();
    this.resizeObserver.disconnect();
    this.pointer.dispose();
    this.controls.dispose();
    this.clearLesson();
    this.pinMarker.dispose();
    this.partMarker.dispose();
    this.boardMarker.dispose();
    this.outline.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  setView(view: StageView): void {
    this.breadboard.group.visible = view === 'bench';
    this.view = view;
  }

  fit(): void {
    this.scene.updateMatrixWorld(true);
    const min = new THREE.Vector3(Infinity, Infinity, Infinity);
    const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    const point = new THREE.Vector3();
    const seen = new THREE.Vector3();
    const box = new THREE.Box3();
    const take = (world: THREE.Vector3, halfX = 0, halfY = 0) => {
      seen.set(world.dot(HOME_RIGHT), world.dot(HOME_UP), world.dot(HOME_DIRECTION));
      min.set(Math.min(min.x, seen.x - halfX), Math.min(min.y, seen.y - halfY), Math.min(min.z, seen.z));
      max.set(Math.max(max.x, seen.x + halfX), Math.max(max.y, seen.y + halfY), Math.max(max.z, seen.z));
    };
    const visit = (obj: THREE.Object3D) => {
      if (!obj.visible || obj.userData.unmeasured) return;
      if (obj instanceof THREE.Sprite) {
        obj.getWorldPosition(point);
        take(point, obj.scale.x / 2, obj.scale.y / 2);
      } else if (obj instanceof THREE.Mesh) {
        if (obj instanceof THREE.InstancedMesh) {
          if (!obj.boundingBox) obj.computeBoundingBox();
          box.copy(obj.boundingBox!);
        } else {
          if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
          box.copy(obj.geometry.boundingBox!);
        }
        if (!box.isEmpty()) {
          for (let corner = 0; corner < 8; corner++) {
            point.set(corner & 1 ? box.max.x : box.min.x, corner & 2 ? box.max.y : box.min.y, corner & 4 ? box.max.z : box.min.z);
            take(point.applyMatrix4(obj.matrixWorld));
          }
        }
      }
      for (const child of obj.children) visit(child);
    };
    visit(this.board.group);
    visit(this.breadboard.group);
    visit(this.lessonGroup);
    if (!Number.isFinite(min.x)) return;

    const centre = new THREE.Vector3()
      .addScaledVector(HOME_RIGHT, (min.x + max.x) / 2)
      .addScaledVector(HOME_UP, (min.y + max.y) / 2)
      .addScaledVector(HOME_DIRECTION, (min.z + max.z) / 2);
    const width = max.x - min.x;
    const height = max.y - min.y;
    const { content } = this;
    const same =
      content.centre.distanceTo(centre) < 2 && Math.abs(content.width - width) < 2 && Math.abs(content.height - height) < 2;
    content.centre.copy(centre);
    content.width = width;
    content.height = height;
    this.frustum();
    if (!same) this.resetView();
  }

  resetView(glide = false): void {
    this.note = null;
    this.fly({ target: this.content.centre, direction: HOME_DIRECTION, zoom: 1 }, glide);
  }

  focus(box: THREE.Box3, { most = 4, note = false, reveal = false }: { most?: number; note?: boolean; reveal?: boolean } = {}): void {
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const { freeW, freeH, perPx } = this.area(this.insetGoal);
    const heading = this.heading();
    const from = beforeNote(this.note, heading);
    let seen = from.zoom * (perPx / this.area(NO_INSET).perPx);
    if (note) {
      const moved = !this.note || !isSameZoom(this.note.to.zoom, heading.zoom);
      seen = moved ? heading.zoom * (perPx / this.area(this.inset).perPx) : heading.zoom;
    }
    const { min: keep, max: cap } = zoomRange(seen, most, this.controls.maxZoom, note);
    const lifted = reveal ? liftUntil(from.direction, (way) => this.isCovered(box, way)) : from.direction;
    const direction = new THREE.Vector3(lifted.x, lifted.y, lifted.z);
    let zoom = fitZoom(sphere.radius, freeW * perPx, freeH * perPx, 0.7, keep, cap);
    const { width, height } = this.extent(box, direction);
    const fits = Math.min((freeW * perPx * 0.94) / width, (freeH * perPx * 0.94) / height);
    if (fits < zoom) zoom = Math.max(fits, keep * 0.55);
    this.note = note ? { from, to: { direction, zoom } } : null;
    this.fly({ target: box.getCenter(new THREE.Vector3()), direction, zoom }, true);
  }

  steer(input: Steer | null): void {
    const moving = input !== null && (input.x !== 0 || input.y !== 0 || input.turn !== 0 || input.zoom !== 0);
    this.steering = moving ? { ...input } : null;
    if (moving) this.flight = null;
  }

  private stepSteer(dt: number): void {
    const steer = this.steering;
    if (!steer || dt <= 0) return;
    this.flight = null;
    const { camera, controls } = this;
    const seconds = dt / 1000;

    if (steer.zoom) {
      camera.zoom = steerZoom(camera.zoom, steer.zoom, dt, STEER.zoom, controls.minZoom, controls.maxZoom);
      camera.updateProjectionMatrix();
    }
    if (steer.turn) {
      const offset = camera.position.clone().sub(controls.target);
      const turned = orbitY(offset.x, offset.z, steer.turn * STEER.turn * seconds);
      camera.position.set(controls.target.x + turned.x, camera.position.y, controls.target.z + turned.z);
      camera.lookAt(controls.target);
    }
    if (steer.x || steer.y) {
      camera.updateMatrixWorld();
      const perPx = (camera.right - camera.left) / this.width / camera.zoom;
      const step = STEER.pan * Math.min(this.width, this.height) * perPx * seconds;
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      const move = right.multiplyScalar(steer.x * step).addScaledVector(up, steer.y * step);
      controls.target.add(move);
      camera.position.add(move);
    }
  }

  private isCovered(box: THREE.Box3, direction: { x: number; y: number; z: number }): boolean {
    const towards = new THREE.Vector3(direction.x, direction.y, direction.z).normalize();
    const roots = [this.board.group, this.breadboard.group, this.lessonGroup].filter((root) => root.visible);
    const ray = new THREE.Raycaster();
    const at = (u: number, v: number) =>
      new THREE.Vector3(THREE.MathUtils.lerp(box.min.x, box.max.x, u), box.max.y, THREE.MathUtils.lerp(box.min.z, box.max.z, v));
    const covered = [at(0.5, 0.5), at(0.2, 0.2), at(0.8, 0.2), at(0.2, 0.8), at(0.8, 0.8)].filter((point) => {
      ray.set(point.addScaledVector(towards, SKIN), towards);
      return ray.intersectObjects(roots).some((hit) => isShown(hit.object));
    });
    return covered.length > 2;
  }

  private extent(box: THREE.Box3, direction: THREE.Vector3): { width: number; height: number } {
    const back = direction.clone().normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(back).normalize();
    const up = back.clone().cross(right).normalize();
    const lo = [Infinity, Infinity];
    const hi = [-Infinity, -Infinity];
    const corner = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
      const along = [corner.dot(right), corner.dot(up)];
      for (const k of [0, 1]) {
        lo[k] = Math.min(lo[k], along[k]);
        hi[k] = Math.max(hi[k], along[k]);
      }
    }
    return { width: hi[0] - lo[0], height: hi[1] - lo[1] };
  }

  remember(): () => void {
    const pose = this.heading();
    return () => {
      this.note = null;
      this.fly(pose, true);
    };
  }

  setInset(inset: Inset, snap = false): void {
    for (const side of SIDES) this.insetGoal[side] = Math.max(0, inset[side] ?? 0);
    if (snap || (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      Object.assign(this.inset, this.insetGoal);
      this.frustum();
    }
  }

  markPart(box: THREE.Box3 | null, onBoard = false): void {
    this.partMarker.group.visible = box !== null && !onBoard;
    this.boardMarker.group.visible = box !== null && onBoard;
    if (!box) return;
    if (!onBoard) return this.partMarker.show(box);
    const flat = box.clone();
    flat.min.y = this.board.surface();
    this.boardMarker.show(flat);
  }

  private pose(): Pose {
    const target = this.controls.target.clone();
    return { target, direction: this.camera.position.clone().sub(target).normalize(), zoom: this.camera.zoom };
  }

  private heading(): Pose {
    if (this.flight) return this.flight.to;
    const now = this.pose();
    const { halted } = this;
    const still =
      halted &&
      halted.at.target.distanceTo(now.target) < STILL &&
      isSameDirection(halted.at.direction, now.direction) &&
      isSameZoom(halted.at.zoom, now.zoom);
    return still ? halted.to : now;
  }

  private applyPose({ target, direction, zoom }: Pose): void {
    this.controls.target.copy(target);
    this.camera.position.copy(target).addScaledVector(direction, CAMERA_DISTANCE);
    this.camera.zoom = zoom;
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  private fly(to: Pose, glide: boolean): void {
    const calm = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.halted = null;
    const goal = { target: to.target.clone(), direction: to.direction.clone().normalize(), zoom: to.zoom };
    if (!glide || calm) {
      this.flight = null;
      this.applyPose(goal);
      return;
    }
    this.flight = { from: this.pose(), to: goal, start: performance.now() };
  }

  private stepFlight(now: number): void {
    const flight = this.flight;
    if (!flight) return;
    const t = ease((now - flight.start) / FLIGHT_MS);
    this.applyPose({
      target: flight.from.target.clone().lerp(flight.to.target, t),
      direction: flight.from.direction.clone().lerp(flight.to.direction, t).normalize(),
      zoom: flight.from.zoom + (flight.to.zoom - flight.from.zoom) * t,
    });
    if (t >= 1) this.flight = null;
  }

  markPin(name: string | null, label = ''): void {
    this.pinMarker.group.visible = name !== null;
    if (name === null) return;
    const p = this.board.pin(name);
    const half = 1.27;
    this.pinMarker.show(
      new THREE.Box3(new THREE.Vector3(p.x - half, p.y - 1, p.z - half), new THREE.Vector3(p.x + half, p.y, p.z + half)),
      label,
    );
  }

  clearLesson(): void {
    this.pointer.clear();
    this.markPart(null);
    for (const child of [...this.lessonGroup.children]) {
      child.removeFromParent();
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats as THREE.Material[]) {
            if (m.userData.shared) continue;
            (m as THREE.MeshStandardMaterial).map?.dispose();
            m.dispose();
          }
        }
      });
    }
  }

  private resize(host: Element): void {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    this.renderer.setSize(width, height, false);
    this.outline.setSize(width, height, this.renderer.getPixelRatio());
    this.width = width;
    this.height = height;
    this.frustum();
  }

  private area(inset: Required<Inset>): { freeW: number; freeH: number; perPx: number } {
    const freeW = Math.max(this.width - inset.left - inset.right, this.width / 3);
    const freeH = Math.max(this.height - inset.top - inset.bottom, this.height / 3);
    return { freeW, freeH, perPx: fitScale(this.content, freeW, freeH, CLOSEST[this.view]) };
  }

  private frustum(): void {
    const { width, height, inset } = this;
    const { freeW, freeH, perPx } = this.area(inset);
    Object.assign(this.camera, {
      left: (-width / 2) * perPx,
      right: (width / 2) * perPx,
      top: (height / 2) * perPx,
      bottom: (-height / 2) * perPx,
    });
    const dx = insetShift(inset.left, inset.right, width - freeW);
    const dy = insetShift(inset.top, inset.bottom, height - freeH);
    if (dx || dy) this.camera.setViewOffset(width, height, -dx, -dy, width, height);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  private stepInset(): void {
    const { inset, insetGoal } = this;
    if (SIDES.every((side) => inset[side] === insetGoal[side])) return;
    for (const side of SIDES) {
      const gap = insetGoal[side] - inset[side];
      inset[side] = Math.abs(gap) < 0.5 ? insetGoal[side] : inset[side] + gap * 0.24;
    }
    this.frustum();
  }

  private frame(now: number): void {
    const dt = Math.min(now - this.last, 100);
    this.last = now;
    this.onTick?.(now, dt);
    this.stepFlight(performance.now());
    this.stepSteer(dt);
    this.stepInset();
    this.controls.update();
    this.camera.updateMatrixWorld();
    for (const listener of this.frameListeners) listener(dt);
    this.pointer.refresh();
    this.outline.render(this.scene, this.camera, this.overlayScene);
  }
}
