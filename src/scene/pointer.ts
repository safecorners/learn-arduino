import * as THREE from 'three';
import { createCallout } from './callout';

/** 3D 화면에서 끌 수 있는 부품 */
export interface Draggable {
  /** 잡을 수 있는 부품. 그 안의 어느 곳을 눌러도 잡혀요. */
  object: THREE.Object3D;
  /** 마우스를 올렸을 때 보이는 이름표 (예: "가림판 · 끌어서 센서를 가려요") */
  label: string;
  /** 잡았어요. */
  start?(): void;
  /**
   * 끄는 동안 불려요. delta는 처음 잡은 점에서 움직인 양(mm, 세계 좌표)이고, 잡은 높이의 수평면 위에서 재요.
   * 한 방향으로만 움직이게 하려면 받는 쪽에서 그 방향의 성분만 써요.
   */
  drag(delta: THREE.Vector3): void;
  /** 놓았어요. */
  end?(): void;
}

interface Grab {
  item: Draggable;
  pointerId: number;
  /** 처음 잡은 높이의 수평면 */
  plane: THREE.Plane;
  from: THREE.Vector3;
}

const UP = new THREE.Vector3(0, 1, 0);

/**
 * 3D 화면의 부품을 마우스나 손가락으로 끄는 조작이에요.
 * 끌 수 있는 부품을 눌렀을 때만 이벤트를 가로채서, 그동안에는 시점(OrbitControls)이 움직이지 않아요.
 * 빈 곳을 누르면 아무것도 하지 않아서 전과 같이 시점이 돌아요.
 */
export class Pointer {
  /** 마우스를 올린 부품을 가리키는 표시. Stage가 덮어 그리는 장면에 넣어요. */
  readonly marker = createCallout();
  private items: Draggable[] = [];
  private hovered: Draggable | null = null;
  private grab: Grab | null = null;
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
    canvas.addEventListener('pointercancel', this.onUp);
    canvas.addEventListener('pointerleave', this.onLeave);
  }

  /** 끌 수 있는 부품을 더해요. */
  add(item: Draggable): void {
    this.items.push(item);
  }

  /** 수업이 바뀔 때 끌 수 있는 부품을 모두 지워요. */
  clear(): void {
    this.release();
    this.items = [];
    this.hover(null);
  }

  dispose(): void {
    this.clear();
    const { canvas } = this;
    canvas.removeEventListener('pointerdown', this.onDown, { capture: true });
    canvas.removeEventListener('pointermove', this.onMove);
    canvas.removeEventListener('pointerup', this.onUp);
    canvas.removeEventListener('pointercancel', this.onUp);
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
    const item = this.items.find(({ object }) => {
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) if (o === object) return true;
      return false;
    });
    return item ? { item, point: hit.point } : null;
  }

  private hover(item: Draggable | null): void {
    if (item !== this.hovered) {
      this.hovered = item;
      if (item) this.marker.show(new THREE.Box3().setFromObject(item.object), item.label);
    }
    // 끄는 동안에는 이름표가 부품을 가리지 않게 숨겨요.
    this.marker.group.visible = item !== null && !this.grab;
    this.canvas.style.cursor = this.grab ? 'grabbing' : item ? 'grab' : '';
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
    if (!picked) return;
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
      this.hover(this.pick(e)?.item ?? null);
      return;
    }
    if (e.pointerId !== grab.pointerId) return;
    this.aim(e);
    const at = this.ray.ray.intersectPlane(grab.plane, new THREE.Vector3());
    if (at) grab.item.drag(at.sub(grab.from));
  };

  private readonly onUp = (e: PointerEvent): void => {
    if (!this.grab || e.pointerId !== this.grab.pointerId) return;
    this.release();
    // 놓은 자리에서 다시 가리켜요 (부품이 움직였으니 표시도 새로 그려요).
    this.hovered = null;
    this.hover(this.pick(e)?.item ?? null);
  };

  private readonly onLeave = (): void => {
    if (!this.grab) this.hover(null);
  };
}
