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

/**
 * 보기 모드마다 가장 가까이 다가가는 축척(mm/px). 장면이 작아도 이보다 크게 보여 주지는 않아요.
 * bench: 보드 + 브레드보드, board: 보드만 크게(둘레에 설명 카드가 놓일 자리를 남겨요), direct: 브레드보드 없이 보드와 부품을 바로 연결
 */
const CLOSEST = { bench: 0.13, board: 0.15, direct: 0.13 } as const;
export type StageView = keyof typeof CLOSEST;
/**
 * 3D 화면의 배경: 크림색 종이와 모눈. 잉크색 윤곽선과 한 벌이에요.
 * WebGL이 뜨기 전에 보이는 CSS 배경(globals.css의 --paper, --paper-edge, --grid)과 같은 색이에요.
 */
const PAPER: Backdrop = { center: '#fbf6ea', edge: '#ece2cd', grid: '#d5c7a9' };
const INK = '#241d15';
/** 아이소메트릭에 가까운 시점: 앞-오른쪽 위에서 내려다봐요. */
const HOME_DIRECTION = new THREE.Vector3(0.62, 0.95, 1).normalize();
/** 처음 시점에서 화면의 오른쪽과 위쪽이 되는 방향 */
const HOME_RIGHT = new THREE.Vector3(0, 1, 0).cross(HOME_DIRECTION).normalize();
const HOME_UP = HOME_DIRECTION.clone().cross(HOME_RIGHT).normalize();
/** 카메라가 보는 점에서 떨어져 있는 거리(mm). 정사영이라 크기에는 영향이 없어요. */
const CAMERA_DISTANCE = 800;
/** 시점이 옮겨 가는 데 걸리는 시간(ms) */
const FLIGHT_MS = 420;

/**
 * 키보드로 시점을 움직이는 빠르기. 누르고 있는 동안 화면을 그릴 때마다 흐른 시간만큼 움직여요.
 * pan: 1초에 화면의 짧은 쪽의 몇 배를 옮기는지, turn: 1초에 도는 각도(라디안), zoom: 1초에 커지는 배수
 */
const STEER = { pan: 0.55, turn: Math.PI / 2, zoom: 2 } as const;

/** 키보드로 시점을 움직이는 방향. 값은 -1, 0, 1이에요. */
export interface Steer {
  /** 보는 자리를 오른쪽(+), 왼쪽(−)으로 */
  x: number;
  /** 보는 자리를 위(+), 아래(−)로 */
  y: number;
  /** 화면을 왼쪽으로 끌 때의 방향(+), 오른쪽으로 끌 때의 방향(−)으로 돌려요. */
  turn: number;
  /** 확대(+), 축소(−) */
  zoom: number;
}

/** 3D 화면에서 카드나 도구 막대, 패널 단추에 가려진 자리(px). 가장자리에서부터 잰 길이예요. */
export interface Inset {
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
}
const SIDES = ['left', 'right', 'top', 'bottom'] as const;

/** 부품에서 카메라까지 이만큼(mm)은 막혀 있어도 가려진 것으로 치지 않아요. 부품의 윗면 자신에 닿는 것이에요. */
const SKIN = 0.2;

/** 보는 점이 이만큼(mm) 안에서 움직였으면 그대로인 것으로 쳐요. */
const STILL = 0.05;

/** 가려진 자리가 없을 때 */
const NO_INSET: Required<Inset> = { left: 0, right: 0, top: 0, bottom: 0 };

/** 시점: 보는 점, 보는 방향, 확대 배율 */
interface Pose extends View<THREE.Vector3> {
  target: THREE.Vector3;
}

/** Three.js 장면, 카메라, 보드, 브레드보드와 렌더 루프를 담당해요. 단위는 mm예요. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 3000);
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;
  readonly board: Board;
  readonly breadboard: Breadboard;
  /** 수업마다 바뀌는 부품과 전선이 들어가요. */
  readonly lessonGroup = new THREE.Group();
  /** 3D 부품을 눌러서 고르는 조작 */
  readonly pointer: Pointer;
  private readonly overlayScene = new THREE.Scene();
  /** 배선 카드에서 고른 핀을 가리키는 표시. 수업이 바뀌어도 남아 있어요. */
  private readonly pinMarker = createCallout('#086b69', 20);
  /** 고른 부품을 둘러싸는 테두리 */
  private readonly partMarker = createFrame('#086b69', 19);
  /** 보드 위의 한 부분을 고를 때의 테두리: 기판 윗면에 그리고, 키 큰 부분(USB 단자, 전원 잭)에 가려지면 감춰요. */
  private readonly boardMarker = createFrame('#086b69', 19, true);

  private readonly outline: OutlinePass;
  private readonly resizeObserver: ResizeObserver;
  private onTick: ((now: number, dt: number) => void) | null = null;
  private readonly frameListeners = new Set<(dt: number) => void>();
  private last = performance.now();
  private width = 1;
  private height = 1;
  private view: StageView = 'bench';
  /** 옮겨 가는 중인 시점 */
  private flight: { from: Pose; to: Pose; start: number } | null = null;
  /** 옮겨 가다가 사용자가 눌러서 멈춘 것: 멈춘 자리와 다다를 시점이었던 것 */
  private halted: { at: Pose; to: Pose } | null = null;
  /** 설명 카드의 작은 것으로 다가간 것: 그 앞에 보던 시점과 다가간 시점 */
  private note: { from: View<THREE.Vector3>; to: View<THREE.Vector3> } | null = null;
  /** 키보드로 움직이는 중인 방향. 누르고 있는 키가 없으면 null이에요. */
  private steering: Steer | null = null;
  /** 카드에 가려진 자리(px). inset은 지금 값이고, insetGoal을 향해 조금씩 옮겨 가요. */
  private readonly inset = { left: 0, right: 0, top: 0, bottom: 0 };
  private readonly insetGoal = { left: 0, right: 0, top: 0, bottom: 0 };
  /** 처음 시점에서 본 장면(보드, 브레드보드, 수업의 부품)의 가운데와 크기(mm). fit()이 재요. */
  private readonly content = { centre: new THREE.Vector3(0, 4, 0), width: 175, height: 110 };
  private readonly projected = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    // 장면의 안티앨리어싱은 OutlinePass의 MSAA 렌더 타깃이 맡아요.
    // 여기 antialias는 그 위에 덮어 그리는 안내 표시(핀 표시, 고른 부품의 테두리)의 가장자리를 다듬어요.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.outline = new OutlinePass(this.renderer, { lineColor: INK, background: PAPER });
    // Neutral 톤 매핑은 색상과 채도를 지켜 줘요 (ACES는 밝은 색을 바래게 해요).
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;

    // 금속과 플라스틱이 주변을 비추도록 실내 환경광을 써요.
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
    // 사용자가 시점을 잡으면 옮겨 가던 것을 멈춰요.
    this.controls.addEventListener('start', () => {
      if (this.flight) this.halted = { at: this.pose(), to: this.flight.to };
      this.flight = null;
    });

    // 종이에 놓인 것처럼, 아래에서 올라오는 빛과 그림자에 따뜻한 색을 줘요.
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

    // 바닥은 투명하고 그림자만 받아요. 배경은 OutlinePass가 그려요.
    // 효과 레이어에 둬서 바닥과 부품 사이에도 실루엣 선이 생기게 해요.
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

  /**
   * 화면을 그릴 때마다 불려요 (시점이 정해진 뒤, 그리기 직전). 3D 위에 얹은 DOM을 부품에 맞출 때 써요.
   * dt는 지난 프레임에서 흐른 시간(ms, 100ms까지)이에요. 스케치를 실행하지 않아도 불려서, 실행과 상관없이 움직이는 것(전류의 구슬)도 여기서 움직여요.
   * 돌려주는 함수를 부르면 그만 불려요.
   */
  onFrame(listener: (dt: number) => void): () => void {
    this.frameListeners.add(listener);
    return () => {
      this.frameListeners.delete(listener);
    };
  }

  /** 3D 화면의 크기(CSS 픽셀) */
  get size(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  /** 세계 좌표의 점이 3D 화면의 어디(CSS 픽셀, 왼쪽 위가 0)에 보이는지 */
  toScreen(point: THREE.Vector3): { x: number; y: number } {
    const p = this.projected.copy(point).project(this.camera);
    return ndcToScreen(p.x, p.y, this.width, this.height);
  }

  /** 렌더 루프를 멈추고 WebGL 자원을 돌려줘요. 그 뒤에는 이 Stage를 쓸 수 없어요. */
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

  /** 보기 모드를 정해요. 브레드보드는 bench에서만 보여요. 수업의 부품을 올린 뒤 fit()으로 화면에 맞춰요. */
  setView(view: StageView): void {
    this.breadboard.group.visible = view === 'bench';
    this.view = view;
  }

  /**
   * 지금 장면(보드, 브레드보드, 수업의 부품과 전선)이 화면에 다 들어오게 맞춰요. 수업의 부품을 올린 뒤에 불러요.
   * 장면의 크기나 자리가 전과 같으면(같은 회로를 쓰는 다음 수업) 보던 시점을 그대로 둬요.
   */
  fit(): void {
    this.scene.updateMatrixWorld(true);
    const min = new THREE.Vector3(Infinity, Infinity, Infinity);
    const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    const point = new THREE.Vector3();
    const seen = new THREE.Vector3();
    const box = new THREE.Box3();
    // 처음 시점에서 화면의 오른쪽(x), 위쪽(y), 카메라 쪽(z)으로 잰 자리
    const take = (world: THREE.Vector3, halfX = 0, halfY = 0) => {
      seen.set(world.dot(HOME_RIGHT), world.dot(HOME_UP), world.dot(HOME_DIRECTION));
      min.set(Math.min(min.x, seen.x - halfX), Math.min(min.y, seen.y - halfY), Math.min(min.z, seen.z));
      max.set(Math.max(max.x, seen.x + halfX), Math.max(max.y, seen.y + halfY), Math.max(max.z, seen.z));
    };
    const visit = (obj: THREE.Object3D) => {
      // 잴 필요가 없는 효과(전선에 덧씌운 전류의 구슬)는 빼요.
      if (!obj.visible || obj.userData.unmeasured) return;
      if (obj instanceof THREE.Sprite) {
        // 이름표는 늘 화면을 보고 있어요.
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

  /** 처음 시점으로 돌아가요. glide: 부드럽게 옮겨 가요 (움직임 줄이기를 켠 기기에서는 바로 옮겨요). */
  resetView(glide = false): void {
    this.note = null;
    this.fly({ target: this.content.centre, direction: HOME_DIRECTION, zoom: 1 }, glide);
  }

  /**
   * 상자가 (카드에 가려지지 않은 자리의) 가운데에 크게 보이도록 다가가요. 보는 방향은 그대로예요.
   * most: 이보다 크게는 다가가지 않아요 (둘레가 함께 보이게).
   * note: 설명 카드로 보는 작은 것이에요. 이미 더 크게 보고 있었으면 물러나지 않아요 (확대해서 찾은 부품).
   *   다음에 조작 카드로 큰 부품을 볼 때는 이 걸음을 없던 것으로 치고, 그 앞의 시점에서 다가가요. 그사이 시점을 움직였으면 움직인 그대로예요.
   * reveal: 지금 방향에서 다른 것에 가려져 있으면 보일 때까지 시점을 위로 들어 올려요 (큰 부품 뒤의 작은 부품).
   */
  focus(box: THREE.Box3, { most = 4, note = false, reveal = false }: { most?: number; note?: boolean; reveal?: boolean } = {}): void {
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    // 카드가 막 뜨는 중이어도, 다 뜬 뒤에 남을 자리에 맞춰요.
    const { freeW, freeH, perPx } = this.area(this.insetGoal);
    const heading = this.heading();
    const from = beforeNote(this.note, heading);
    // 카드가 덮은 만큼 장면 전체가 작게 맞춰지므로, 카드를 열기 전의 크기를 기준으로 해요.
    let seen = from.zoom * (perPx / this.area(NO_INSET).perPx);
    if (note) {
      // 설명 카드끼리 옮겨 갈 때는 다가간 배율 그대로, 아니면 지금 보이는 크기 그대로예요.
      const moved = !this.note || !isSameZoom(this.note.to.zoom, heading.zoom);
      seen = moved ? heading.zoom * (perPx / this.area(this.inset).perPx) : heading.zoom;
    }
    const { min: keep, max: cap } = zoomRange(seen, most, this.controls.maxZoom, note);
    const lifted = reveal ? liftUntil(from.direction, (way) => this.isCovered(box, way)) : from.direction;
    const direction = new THREE.Vector3(lifted.x, lifted.y, lifted.z);
    let zoom = fitZoom(sphere.radius, freeW * perPx, freeH * perPx, 0.7, keep, cap);
    // 긴 부품(브레드보드)은 그 크기로는 남은 자리에 다 들어오지 않아요. 화면에 비친 너비와 높이로 맞춰,
    // 양 끝이 카드 밑이나 화면 밖으로 나가지 않을 만큼만 물러나요.
    const { width, height } = this.extent(box, direction);
    const fits = Math.min((freeW * perPx * 0.94) / width, (freeH * perPx * 0.94) / height);
    if (fits < zoom) zoom = Math.max(fits, keep * 0.55);
    this.note = note ? { from, to: { direction, zoom } } : null;
    this.fly({ target: box.getCenter(new THREE.Vector3()), direction, zoom }, true);
  }

  /**
   * 키보드로 시점을 움직여요. 방향을 주면 다시 부를 때까지 화면을 그릴 때마다 그쪽으로 움직이고, null이면 멈춰요.
   * 마우스로 시점을 잡을 때처럼, 옮겨 가던 것(화면 초기화, 여기로 확대)은 멈춰요.
   */
  steer(input: Steer | null): void {
    const moving = input !== null && (input.x !== 0 || input.y !== 0 || input.turn !== 0 || input.zoom !== 0);
    this.steering = moving ? { ...input } : null;
    if (moving) this.flight = null;
  }

  /** 키를 누르고 있으면 흐른 시간(ms)만큼 시점을 움직여요. */
  private stepSteer(dt: number): void {
    const steer = this.steering;
    if (!steer || dt <= 0) return;
    // 누르고 있는 동안에는 옮겨 가던 것(화면 초기화, 여기로 확대)보다 키가 먼저예요.
    this.flight = null;
    const { camera, controls } = this;
    const seconds = dt / 1000;

    if (steer.zoom) {
      camera.zoom = steerZoom(camera.zoom, steer.zoom, dt, STEER.zoom, controls.minZoom, controls.maxZoom);
      camera.updateProjectionMatrix();
    }
    if (steer.turn) {
      // 보는 점을 지나는 세로축 둘레로 카메라를 돌려요. 내려다보는 각도는 그대로예요.
      const offset = camera.position.clone().sub(controls.target);
      const turned = orbitY(offset.x, offset.z, steer.turn * STEER.turn * seconds);
      camera.position.set(controls.target.x + turned.x, camera.position.y, controls.target.z + turned.z);
      camera.lookAt(controls.target);
    }
    if (steer.x || steer.y) {
      // 화면에서 같은 빠르기로 보이게, 확대한 만큼 세계에서는 덜 옮겨요.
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

  /** 상자의 윗면을 direction 쪽에서 볼 때 절반 넘게 다른 것에 가려지는지. 가운데와 네 귀퉁이 안쪽의 다섯 곳을 봐요. */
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

  /** 상자를 direction 쪽에서 볼 때 화면에 비치는 너비와 높이 (월드 단위) */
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

  /** 지금 시점(옮겨 가는 중이면 다다를 시점)을 기억해 둬요. 돌려받은 함수를 부르면 그 시점으로 부드럽게 돌아가요. */
  remember(): () => void {
    const pose = this.heading();
    return () => {
      this.note = null;
      this.fly(pose, true);
    };
  }

  /**
   * 3D 화면의 가장자리가 카드에 가려졌다고 알려요. 장면이 남은 자리로 비켜나고, 그 안에 다 들어오게 맞춰져요.
   * 보는 점과 배율은 그대로 두고 카메라가 담는 범위만 옮겨서, 카드를 닫으면 보던 그대로 돌아와요.
   */
  setInset(inset: Inset, snap = false): void {
    for (const side of SIDES) this.insetGoal[side] = Math.max(0, inset[side] ?? 0);
    if (snap || (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      Object.assign(this.inset, this.insetGoal);
      this.frustum();
    }
  }

  /**
   * 고른 부품을 테두리로 둘러싸요. null이면 지워요.
   * onBoard: 보드 위의 한 부분(USB 단자, 칩, 핀 헤더 …)이면 기판 윗면에 테두리를 그려요.
   */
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

  /**
   * 다다를 시점. 옮겨 가는 중이 아니면 지금 시점이에요.
   * 3D를 누르면 옮겨 가던 것이 멈추는데, 시점을 움직이지 않고 부품만 골랐으면 그때도 다다를 시점이에요.
   */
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

  /** 옮겨 가는 중이면 한 걸음 나아가요. */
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

  /** 보드의 핀을 고리와 이름표로 가리켜요. name이 null이면 표시를 지워요. */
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

  /** 이전 수업의 부품을 지우고 GPU 자원을 해제해요. 공유 재질은 남겨 둬요. */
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

  /** 가려지지 않은 자리(px)와, 거기에 장면이 다 들어오는 축척(mm/px) */
  private area(inset: Required<Inset>): { freeW: number; freeH: number; perPx: number } {
    // 카드가 화면을 거의 다 덮어도 장면이 점처럼 작아지지 않게, 남은 자리를 화면의 3분의 1 아래로는 보지 않아요.
    const freeW = Math.max(this.width - inset.left - inset.right, this.width / 3);
    const freeH = Math.max(this.height - inset.top - inset.bottom, this.height / 3);
    return { freeW, freeH, perPx: fitScale(this.content, freeW, freeH, CLOSEST[this.view]) };
  }

  /** 카메라가 담는 범위를 정해요. 보는 점은 가려지지 않은 자리의 한가운데에 와요. */
  private frustum(): void {
    const { width, height, inset } = this;
    const { freeW, freeH, perPx } = this.area(inset);
    Object.assign(this.camera, {
      left: (-width / 2) * perPx,
      right: (width / 2) * perPx,
      top: (height / 2) * perPx,
      bottom: (-height / 2) * perPx,
    });
    // 그림을 가려진 쪽의 반대로 밀어요. 보기 창을 옮기는 방식이라, 확대해도 민 거리(px)가 그대로예요.
    const dx = insetShift(inset.left, inset.right, width - freeW);
    const dy = insetShift(inset.top, inset.bottom, height - freeH);
    if (dx || dy) this.camera.setViewOffset(width, height, -dx, -dy, width, height);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  /** 카드에 가려진 자리가 바뀌는 중이면 한 걸음 나아가요. */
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
    // 그리기 전에 카메라 행렬을 맞춰 둬야 toScreen()이 이번 그림과 같은 자리를 돌려줘요.
    this.camera.updateMatrixWorld();
    for (const listener of this.frameListeners) listener(dt);
    // 시점이 바뀌었으면 가만히 있는 마우스 아래의 부품도 다시 찾아요. 점의 자리가 이번 그림에 맞춰진 뒤(위)라야 커서가 점과 어긋나지 않아요.
    this.pointer.refresh();
    this.outline.render(this.scene, this.camera, this.overlayScene);
  }
}
