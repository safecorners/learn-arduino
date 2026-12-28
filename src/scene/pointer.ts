import * as THREE from 'three';

export interface Selectable {
  id: string;
  object: THREE.Object3D;
  within?: THREE.Box3;
  select?: boolean;
}

export interface Hit {
  object: THREE.Object3D;
  point: THREE.Vector3;
}

const CLICK_SLOP = 5;
const STILL = 1e-6;

export function matchHit(list: readonly Selectable[], hit: Hit | null | undefined): { hover: string | null; select: string | null } {
  let hover: string | null = null;
  if (hit) {
    for (const s of list) {
      if (!isInside(hit.object, s.object) || (s.within && !s.within.containsPoint(hit.point))) continue;
      hover ??= s.id;
      if (s.select !== false) return { hover, select: s.id };
    }
  }
  return { hover, select: null };
}

export function matchHits(list: readonly Selectable[], hits: readonly Hit[]): { hover: string | null; select: string | null } {
  const seen = hits.filter((hit) => isShown(hit.object));
  const onPart = seen.find((hit) => list.some((s) => isInside(hit.object, s.object)));
  const found = matchHit(list, onPart);
  return { hover: seen[0] === onPart ? found.hover : null, select: found.select };
}

export class Pointer {
  onSelect: ((id: string | null) => void) | null = null;
  onHover: ((id: string | null, point: { x: number; y: number }) => void) | null = null;
  spotAt: ((x: number, y: number) => string | null) | null = null;
  private selectables: Selectable[] = [];
  private roots: THREE.Object3D[] = [];
  private press: { x: number; y: number; pointerId: number } | null = null;
  private tapped = false;
  private moved: { x: number; y: number } | null = null;
  private rest: { x: number; y: number } | null = null;
  private readonly seenView = new THREE.Matrix4();
  private readonly seenLens = new THREE.Matrix4();
  private changed = false;
  private frame = 0;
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
    canvas.addEventListener('touchend', this.onTouchEnd);
  }

  setSelectables(list: Selectable[], occluders: THREE.Object3D[] = []): void {
    this.selectables = list;
    this.changed = true;
    const all = new Set([...list.map((s) => s.object), ...occluders]);
    this.roots = [...all].filter((object) => !hasAncestorIn(object, all));
  }

  refresh(): void {
    const { camera } = this;
    if (!this.changed && isStill(this.seenView, camera.matrixWorld) && this.seenLens.equals(camera.projectionMatrix)) return;
    this.changed = false;
    this.seenView.copy(camera.matrixWorld);
    this.seenLens.copy(camera.projectionMatrix);
    if (this.rest && !this.frame) this.point(this.rest);
  }

  clear(): void {
    this.setSelectables([]);
    this.press = null;
    this.canvas.style.cursor = '';
    this.drop({ x: 0, y: 0 });
  }

  dispose(): void {
    this.clear();
    this.onSelect = null;
    this.onHover = null;
    this.spotAt = null;
    const { canvas } = this;
    canvas.removeEventListener('pointerdown', this.onDown);
    canvas.removeEventListener('pointermove', this.onMove);
    canvas.removeEventListener('pointerup', this.onUp);
    canvas.removeEventListener('pointercancel', this.onCancel);
    canvas.removeEventListener('pointerleave', this.onLeave);
    canvas.removeEventListener('touchend', this.onTouchEnd);
  }

  private pick(clientX: number, clientY: number): { hover: string | null; select: string | null } {
    if (!this.selectables.length) return { hover: null, select: null };
    const box = this.canvas.getBoundingClientRect();
    const x = ((clientX - box.left) / box.width) * 2 - 1;
    const y = -((clientY - box.top) / box.height) * 2 + 1;
    this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera);
    const found = matchHits(
      this.selectables,
      this.ray.intersectObjects(
        this.roots.filter((o) => o.visible),
        true,
      ),
    );
    return { hover: found.hover, select: this.spotAt?.(clientX - box.left, clientY - box.top) ?? found.select };
  }

  private point(at: { x: number; y: number }): void {
    const found = this.pick(at.x, at.y);
    this.canvas.style.cursor = found.select === null ? '' : 'pointer';
    this.onHover?.(found.hover, at);
  }

  private drop(point: { x: number; y: number }): void {
    this.moved = null;
    this.rest = null;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.onHover?.(null, point);
  }

  private readonly onDown = (e: PointerEvent): void => {
    this.tapped = false;
    if (e.button === 0) this.press = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    if (this.moved) this.canvas.style.cursor = this.pick(e.clientX, e.clientY).select === null ? '' : 'pointer';
    this.drop({ x: e.clientX, y: e.clientY });
  };

  private readonly onMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    if (e.buttons) {
      this.drop({ x: e.clientX, y: e.clientY });
      return;
    }
    this.moved = { x: e.clientX, y: e.clientY };
    this.frame ||= requestAnimationFrame(this.look);
  };

  private readonly look = (): void => {
    this.frame = 0;
    const moved = this.moved;
    this.moved = null;
    if (!moved) return;
    this.rest = moved;
    this.point(moved);
  };

  private readonly onUp = (e: PointerEvent): void => {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) return;
    this.press = null;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > CLICK_SLOP) return;
    this.tapped = true;
    this.onSelect?.(this.pick(e.clientX, e.clientY).select);
  };

  private readonly onTouchEnd = (e: TouchEvent): void => {
    if (!this.tapped) return;
    this.tapped = false;
    e.preventDefault();
    (this.canvas.ownerDocument.activeElement as HTMLElement | null)?.blur();
  };

  private readonly onCancel = (e: PointerEvent): void => {
    if (this.press?.pointerId === e.pointerId) this.press = null;
  };

  private readonly onLeave = (e: PointerEvent): void => {
    this.canvas.style.cursor = '';
    this.drop({ x: e.clientX, y: e.clientY });
  };
}

function isStill(seen: THREE.Matrix4, now: THREE.Matrix4): boolean {
  for (let i = 0; i < 16; i += 1) if (!(Math.abs(seen.elements[i] - now.elements[i]) <= STILL)) return false;
  return true;
}

function isInside(node: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = node; o; o = o.parent) if (o === root) return true;
  return false;
}

export function isShown(node: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = node; o; o = o.parent) if (!o.visible) return false;
  return true;
}

function hasAncestorIn(node: THREE.Object3D, set: ReadonlySet<THREE.Object3D>): boolean {
  for (let o = node.parent; o; o = o.parent) if (set.has(o)) return true;
  return false;
}
