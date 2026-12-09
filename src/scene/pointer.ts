import * as THREE from 'three';
import { createCallout } from './callout';

/** 3D 화면에서 끌거나 누를 수 있는 부품 */
export interface Draggable {
  /** 잡을 수 있는 부품. 그 안의 어느 곳을 눌러도 잡혀요. */
  object: THREE.Object3D;
  /** 마우스를 올렸을 때 보이는 이름표 (예: "가림판 · 끌어서 센서를 가려요") */
  label: string;
  /**
   * drag(기본): 잡고 끄는 부품이에요. 손 모양 커서를 보여 줘요.
   * press: 끌지 않고 누르고 있는 부품(버튼)이에요. 손가락 커서를 보여 주고, start()와 end() 사이가 누르고 있는 동안이에요.
   */
  kind?: 'drag' | 'press';
  /** 잡았어요 (눌렀어요). */
  start?(): void;
  /**
   * 끄는 동안 불려요. delta는 처음 잡은 점에서 움직인 양(mm, 세계 좌표)이고, 잡은 높이의 수평면 위에서 재요.
   * 한 방향으로만 움직이게 하려면 받는 쪽에서 그 방향의 성분만 써요.
   */
  drag?(delta: THREE.Vector3): void;
  /** 놓았어요 (뗐어요). 포인터가 화면 밖으로 나가 놓여도 불려요. */
  end?(): void;
}

/** 3D 화면에서 눌러서 고를 수 있는 부품 */
export interface Selectable {
  id: string;
  object: THREE.Object3D;
  /** 있으면, 닿은 점이 이 상자 안일 때만 골라요 (보드 위의 한 부분). */
  within?: THREE.Box3;
}

interface Grab {
  item: Draggable;
  pointerId: number;
  /** 처음 잡은 높이의 수평면 */
  plane: THREE.Plane;
  from: THREE.Vector3;
}

const UP = new THREE.Vector3(0, 1, 0);
/** 누른 자리에서 이만큼(px) 안에서 떼면 끌기가 아니라 누르기로 봐요. */
const CLICK_SLOP = 5;

/**
 * 3D 화면의 부품을 마우스나 손가락으로 끌거나 누르고, 눌러서 고르는 조작이에요.
 * 끌거나 누를 수 있는 부품을 눌렀을 때만 이벤트를 가로채서, 그동안에는 시점(OrbitControls)이 움직이지 않아요.
 * 그 밖의 곳은 가로채지 않아요. 끌면 전과 같이 시점이 돌고, 제자리에서 떼면 그 자리의 부품을 골라요.
 */
export class Pointer {
  /** 마우스를 올린 부품을 가리키는 표시. Stage가 덮어 그리는 장면에 넣어요. */
  readonly marker = createCallout();
  /** 부품을 눌러서 골랐을 때. 빈 곳을 누르면 null이에요. */
  onSelect: ((id: string | null) => void) | null = null;
  private items: Draggable[] = [];
  private selectables: Selectable[] = [];
  private hovered: Draggable | null = null;
  private grab: Grab | null = null;
  /** 끌 수 없는 곳을 누른 자리 */
  private press: { x: number; y: number; pointerId: number } | null = null;
  private readonly ray = new THREE.Raycaster();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: THREE.Camera,
  ) {
    this.marker.group.visible = false;
    // 캡처 단계에서 먼저 받아야 OrbitControls보다 앞서 가로챌 수 있어요.
    canvas.addEventListener('pointerdown', this.onDown, { capture: true });
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onCancel);
    canvas.addEventListener('pointerleave', this.onLeave);
  }

  /** 끌 수 있는 부품을 더해요. */
  add(item: Draggable): void {
    this.items.push(item);
  }

  /** 눌러서 고를 수 있는 부품을 정해요. 앞에 적은 것이 먼저예요 (보드의 한 부분이 보드 전체보다 먼저). */
  setSelectables(list: Selectable[]): void {
    this.selectables = list;
  }

  /** 수업이 바뀔 때 끌 수 있는 부품과 고를 수 있는 부품을 모두 지워요. */
  clear(): void {
    this.release();
    this.items = [];
    this.selectables = [];
    this.press = null;
    this.hover(null);
  }

  dispose(): void {
    this.clear();
    this.onSelect = null;
    const { canvas } = this;
    canvas.removeEventListener('pointerdown', this.onDown, { capture: true });
    canvas.removeEventListener('pointermove', this.onMove);
    canvas.removeEventListener('pointerup', this.onUp);
    canvas.removeEventListener('pointercancel', this.onCancel);
    canvas.removeEventListener('pointerleave', this.onLeave);
    this.marker.dispose();
  }

  /** 마우스 광선을 만들어요. */
  private aim(e: PointerEvent): void {
    const box = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 2 - 1;
    const y = -((e.clientY - box.top) / box.height) * 2 + 1;
    this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera);
  }

  /** 마우스 아래의 끌 수 있는 부품과 닿은 점 */
  private pick(e: PointerEvent): { item: Draggable; point: THREE.Vector3 } | null {
    if (!this.items.length) return null;
    this.aim(e);
    const [hit] = this.ray.intersectObjects(
      this.items.map((item) => item.object),
      true,
    );
    if (!hit) return null;
    const item = this.items.find(({ object }) => isInside(hit.object, object));
    return item ? { item, point: hit.point } : null;
  }

  /** 마우스 아래에서 가장 앞에 있는, 고를 수 있는 부품의 id */
  private pickSelectable(e: PointerEvent): string | null {
    if (!this.selectables.length) return null;
    this.aim(e);
    const objects = [...new Set(this.selectables.map((s) => s.object))].filter((o) => o.visible);
    const [hit] = this.ray.intersectObjects(objects, true);
    if (!hit) return null;
    const found = this.selectables.find(
      (s) => isInside(hit.object, s.object) && (!s.within || s.within.containsPoint(hit.point)),
    );
    return found?.id ?? null;
  }

  private hover(item: Draggable | null, selectable = false): void {
    if (item !== this.hovered) {
      this.hovered = item;
      if (item) this.marker.show(new THREE.Box3().setFromObject(item.object), item.label);
    }
    // 끄는 동안에는 이름표가 부품을 가리지 않게 숨겨요.
    this.marker.group.visible = item !== null && !this.grab;
    const press = (this.grab?.item ?? item)?.kind === 'press';
    this.canvas.style.cursor = this.grab
      ? press ? 'pointer' : 'grabbing'
      : item ? (press ? 'pointer' : 'grab') : selectable ? 'pointer' : '';
  }

  private release(): void {
    const grab = this.grab;
    if (!grab) return;
    this.grab = null;
    if (this.canvas.hasPointerCapture(grab.pointerId)) this.canvas.releasePointerCapture(grab.pointerId);
    grab.item.end?.();
  }

  private readonly onDown = (e: PointerEvent): void => {
    if (e.button !== 0 || this.grab) return;
    const picked = this.pick(e);
    if (!picked) {
      // 시점을 돌리는 조작은 그대로 두고, 제자리에서 떼는지만 지켜봐요.
      this.press = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
      return;
    }
    // 시점을 돌리는 조작으로 넘어가지 않게 해요.
    e.stopImmediatePropagation();
    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);
    this.grab = {
      item: picked.item,
      pointerId: e.pointerId,
      plane: new THREE.Plane().setFromNormalAndCoplanarPoint(UP, picked.point),
      from: picked.point.clone(),
    };
    picked.item.start?.();
    this.hover(picked.item);
  };

  private readonly onMove = (e: PointerEvent): void => {
    const grab = this.grab;
    if (!grab) {
      // 시점을 돌리는 동안에는 가리키는 것을 바꾸지 않아요.
      if (e.buttons) return;
      const item = this.pick(e)?.item ?? null;
      this.hover(item, !item && this.pickSelectable(e) !== null);
      return;
    }
    if (e.pointerId !== grab.pointerId) return;
    this.aim(e);
    const at = this.ray.ray.intersectPlane(grab.plane, new THREE.Vector3());
    if (at) grab.item.drag?.(at.sub(grab.from));
  };

  private readonly onUp = (e: PointerEvent): void => {
    const press = this.press;
    if (press && e.pointerId === press.pointerId) {
      this.press = null;
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) <= CLICK_SLOP) this.onSelect?.(this.pickSelectable(e));
      return;
    }
    if (!this.grab || e.pointerId !== this.grab.pointerId) return;
    this.release();
    // 놓은 자리에서 다시 가리켜요 (부품이 움직였으니 표시도 새로 그려요).
    this.hovered = null;
    this.hover(this.pick(e)?.item ?? null);
  };

  private readonly onCancel = (e: PointerEvent): void => {
    if (this.press?.pointerId === e.pointerId) this.press = null;
    if (this.grab?.pointerId === e.pointerId) this.release();
  };

  private readonly onLeave = (): void => {
    if (!this.grab) this.hover(null);
  };
}

/** node가 root이거나 그 안에 있는지 */
function isInside(node: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = node; o; o = o.parent) if (o === root) return true;
  return false;
}
