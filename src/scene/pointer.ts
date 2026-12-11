import * as THREE from 'three';

/** 3D 화면에서 눌러서 고를 수 있는 부품 */
export interface Selectable {
  id: string;
  object: THREE.Object3D;
  /** 있으면, 닿은 점이 이 상자 안일 때만 골라요 (보드 위의 한 부분). */
  within?: THREE.Box3;
}

/** 누른 자리에서 이만큼(px) 안에서 떼면 끌기가 아니라 누르기로 봐요. */
const CLICK_SLOP = 5;

/**
 * 3D 화면의 부품을 마우스나 손가락으로 눌러서 고르는 조작이에요.
 * 이벤트를 가로채지 않아요. 끌면 시점(OrbitControls)이 돌고, 제자리에서 떼면 그 자리의 부품을 골라요.
 */
export class Pointer {
  /** 부품을 눌러서 골랐을 때. 빈 곳을 누르면 null이에요. */
  onSelect: ((id: string | null) => void) | null = null;
  private selectables: Selectable[] = [];
  /** 누른 자리 */
  private press: { x: number; y: number; pointerId: number } | null = null;
  private readonly ray = new THREE.Raycaster();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: THREE.Camera,
  ) {
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onCancel);
    canvas.addEventListener('pointerleave', this.onLeave);
  }

  /** 눌러서 고를 수 있는 부품을 정해요. 앞에 적은 것이 먼저예요 (보드의 한 부분이 보드 전체보다 먼저). */
  setSelectables(list: Selectable[]): void {
    this.selectables = list;
  }

  /** 수업이 바뀔 때 고를 수 있는 부품을 모두 지워요. */
  clear(): void {
    this.selectables = [];
    this.press = null;
    this.canvas.style.cursor = '';
  }

  dispose(): void {
    this.clear();
    this.onSelect = null;
    const { canvas } = this;
    canvas.removeEventListener('pointerdown', this.onDown);
    canvas.removeEventListener('pointermove', this.onMove);
    canvas.removeEventListener('pointerup', this.onUp);
    canvas.removeEventListener('pointercancel', this.onCancel);
    canvas.removeEventListener('pointerleave', this.onLeave);
  }

  /** 마우스 아래에서 가장 앞에 있는, 고를 수 있는 부품의 id */
  private pick(e: PointerEvent): string | null {
    if (!this.selectables.length) return null;
    const box = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 2 - 1;
    const y = -((e.clientY - box.top) / box.height) * 2 + 1;
    this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera);
    const objects = [...new Set(this.selectables.map((s) => s.object))].filter((o) => o.visible);
    const [hit] = this.ray.intersectObjects(objects, true);
    if (!hit) return null;
    const found = this.selectables.find(
      (s) => isInside(hit.object, s.object) && (!s.within || s.within.containsPoint(hit.point)),
    );
    return found?.id ?? null;
  }

  private readonly onDown = (e: PointerEvent): void => {
    // 시점을 돌리는 조작은 그대로 두고, 제자리에서 떼는지만 지켜봐요.
    if (e.button === 0) this.press = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
  };

  private readonly onMove = (e: PointerEvent): void => {
    // 시점을 돌리는 동안에는 가리키는 것을 바꾸지 않아요.
    if (e.buttons) return;
    this.canvas.style.cursor = this.pick(e) === null ? '' : 'pointer';
  };

  private readonly onUp = (e: PointerEvent): void => {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) return;
    this.press = null;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) <= CLICK_SLOP) this.onSelect?.(this.pick(e));
  };

  private readonly onCancel = (e: PointerEvent): void => {
    if (this.press?.pointerId === e.pointerId) this.press = null;
  };

  private readonly onLeave = (): void => {
    this.canvas.style.cursor = '';
  };
}

/** node가 root이거나 그 안에 있는지 */
function isInside(node: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = node; o; o = o.parent) if (o === root) return true;
  return false;
}
