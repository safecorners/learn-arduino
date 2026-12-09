import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createBoard, type Board } from './board';
import { createCallout } from './callout';
import { FX_LAYER, OutlinePass, type Backdrop } from './outlinePass';
import { createBreadboard, type Breadboard } from './parts';
import { Pointer } from './pointer';

/** 화면 높이에 담을 세계 크기(mm). 작을수록 크게 보여요. */
const VIEW_HEIGHT = 128;
/**
 * 보기 모드마다 처음 시점.
 * bench: 보드 + 브레드보드, board: 보드만 크게, direct: 브레드보드 없이 보드와 부품을 바로 연결
 */
const HOMES = {
  bench: { target: new THREE.Vector3(2, 4, 2), zoom: 1 },
  board: { target: new THREE.Vector3(-38, 4, 0), zoom: 1.55 },
  direct: { target: new THREE.Vector3(6, 8, -2), zoom: 1 },
} as const;
export type StageView = keyof typeof HOMES;
/**
 * 3D 화면의 배경: 크림색 종이와 모눈. 잉크색 윤곽선과 한 벌이에요.
 * WebGL이 뜨기 전에 보이는 CSS 배경(globals.css의 --paper, --paper-edge, --grid)과 같은 색이에요.
 */
const PAPER: Backdrop = { center: '#fbf6ea', edge: '#ece2cd', grid: '#d5c7a9' };
const INK = '#241d15';
/** 아이소메트릭에 가까운 시점: 앞-오른쪽 위에서 내려다봐요. */
const HOME_DIRECTION = new THREE.Vector3(0.62, 0.95, 1).normalize();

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
  /** 윤곽선 합성 뒤에 맨 위로 그리는 수업용 표시(이름표, 화살표) */
  readonly overlay = new THREE.Group();
  /** 3D 부품을 끄는 조작. 수업이 끌 수 있는 부품을 등록해요. */
  readonly pointer: Pointer;
  private readonly overlayScene = new THREE.Scene();
  /** 배선 표에서 고른 핀을 가리키는 표시. 수업이 바뀌어도 남아 있어요. */
  private readonly pinMarker = createCallout('#086b69', 20);

  private readonly outline: OutlinePass;
  private readonly resizeObserver: ResizeObserver;
  private onTick: ((now: number, dt: number) => void) | null = null;
  private last = performance.now();
  private aspect = 1;
  private view: StageView = 'bench';

  constructor(canvas: HTMLCanvasElement) {
    // 장면의 안티앨리어싱은 OutlinePass의 MSAA 렌더 타깃이 맡아요.
    // 여기 antialias는 그 위에 덮어 그리는 안내 표시(각도판, 이름표)의 가장자리를 다듬어요.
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
    this.overlayScene.add(this.overlay, this.pinMarker.group, this.pointer.marker.group);
    this.scene.updateMatrixWorld(true);

    this.resetView();
    const host = canvas.parentElement ?? canvas;
    this.resizeObserver = new ResizeObserver(() => this.resize(host));
    this.resizeObserver.observe(host);
    this.resize(host);

    this.renderer.setAnimationLoop((now) => this.frame(now));
  }

  setTick(fn: ((now: number, dt: number) => void) | null): void {
    this.onTick = fn;
  }

  /** 렌더 루프를 멈추고 WebGL 자원을 돌려줘요. 그 뒤에는 이 Stage를 쓸 수 없어요. */
  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.onTick = null;
    this.resizeObserver.disconnect();
    this.pointer.dispose();
    this.controls.dispose();
    this.clearLesson();
    this.pinMarker.dispose();
    this.outline.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  /** 보기 모드를 정해요. 브레드보드는 bench에서만 보이고, 모드가 바뀔 때만 시점을 되돌려요. */
  setView(view: StageView): void {
    this.breadboard.group.visible = view === 'bench';
    if (view === this.view) return;
    this.view = view;
    this.resetView();
  }

  resetView(): void {
    const home = HOMES[this.view];
    this.controls.target.copy(home.target);
    this.camera.position.copy(home.target).addScaledVector(HOME_DIRECTION, 800);
    this.camera.zoom = home.zoom;
    this.camera.updateProjectionMatrix();
    this.controls.update();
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
    for (const child of [...this.lessonGroup.children, ...this.overlay.children]) {
      child.removeFromParent();
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite || obj instanceof THREE.LineSegments) {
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
    this.aspect = width / height;
    // 좁은 화면에서는 보드와 브레드보드가 모두 들어오도록 높이를 늘려요.
    const h = Math.max(VIEW_HEIGHT, 175 / this.aspect);
    Object.assign(this.camera, { left: (-h * this.aspect) / 2, right: (h * this.aspect) / 2, top: h / 2, bottom: -h / 2 });
    this.camera.updateProjectionMatrix();
  }

  private frame(now: number): void {
    const dt = Math.min(now - this.last, 100);
    this.last = now;
    this.onTick?.(now, dt);
    this.controls.update();
    this.outline.render(this.scene, this.camera, this.overlayScene);
  }
}
