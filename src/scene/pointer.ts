import * as THREE from 'three';

/** 3D 화면에서 가리킬 수 있는 부품. 눌러서 고르거나, 올려서 말풍선을 봐요. */
export interface Selectable {
  id: string;
  object: THREE.Object3D;
  /** 있으면, 닿은 점이 이 상자 안일 때만 골라요 (보드 위의 한 부분). */
  within?: THREE.Box3;
  /** false면 올릴 수만 있어요. 말풍선은 뜨지만 눌러도 고르지 않고, 커서도 바뀌지 않아요. */
  select?: boolean;
}

/** 광선이 닿은 곳 */
export interface Hit {
  object: THREE.Object3D;
  point: THREE.Vector3;
}

/** 누른 자리에서 이만큼(px) 안에서 떼면 끌기가 아니라 누르기로 봐요. */
const CLICK_SLOP = 5;
/** 시점의 행렬이 이만큼도 달라지지 않았으면 그대로인 것으로 봐요. 화면에서는 한 점에 한참 못 미쳐서 눈에 보이지 않아요. */
const STILL = 1e-6;

/**
 * 광선이 닿은 곳에서 올린 것과 누를 것을 찾아요. 목록의 앞에 적은 것이 먼저예요.
 * hover: 닿은 곳을 품은 첫 항목. select: 그 가운데 누를 수 있는 첫 항목 (올릴 수만 있는 것은 건너뛰어요).
 */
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

/**
 * 광선이 지나간 곳들(가까운 것부터)에서 올린 것과 누를 것을 찾아요.
 * 누를 것은 전과 같아요: 가리킬 수 있는 물체에 닿은 첫 곳으로 정해요 (그 앞의 점퍼선은 지나쳐요).
 * 올린 것은 눈에 보이는 대로예요: 가리킬 수 없는 것(점퍼선)이 앞을 가리면 뒤의 부품 이름을 대지 않아요.
 * 숨긴 물체(빼 둔 선, 다른 보기의 브레드보드)에 닿은 곳은 없는 것으로 쳐요.
 */
export function matchHits(list: readonly Selectable[], hits: readonly Hit[]): { hover: string | null; select: string | null } {
  const seen = hits.filter((hit) => isShown(hit.object));
  const onPart = seen.find((hit) => list.some((s) => isInside(hit.object, s.object)));
  const found = matchHit(list, onPart);
  return { hover: seen[0] === onPart ? found.hover : null, select: found.select };
}

/**
 * 3D 화면의 부품을 마우스나 손가락으로 가리키는 조작이에요.
 * 이벤트를 가로채지 않아요. 끌면 시점(OrbitControls)이 돌고, 제자리에서 떼면 그 자리의 부품을 골라요.
 * 마우스를 올리면 그 아래의 부품을 알려요 (말풍선).
 */
export class Pointer {
  /** 부품을 눌러서 골랐을 때. 빈 곳을 누르면 null이에요. */
  onSelect: ((id: string | null) => void) | null = null;
  /**
   * 마우스 아래의 부품을 살펴볼 때마다 (마우스가 움직였거나, 가만히 있는데 시점이 바뀌었을 때).
   * point는 마우스의 자리(화면 좌표)예요. 부품이 없거나, 벗어나거나, 누르거나, 끄는 동안에는 null이에요.
   * 터치는 올리기로 치지 않아요.
   */
  onHover: ((id: string | null, point: { x: number; y: number }) => void) | null = null;
  /**
   * 3D 화면 안의 한 자리(왼쪽 위에서 잰 px)에 찍힌 점의 부품 id. 점이 없으면 null이에요.
   * 점은 부품 위의 허공에 찍혀서 그 자리의 광선은 뒤의 것에 닿기도 해요. 그래서 누를 것은 점에 먼저 물어요.
   * 올린 것(말풍선)은 묻지 않아요. 마우스 아래에 보이는 것의 이름을 대야 해서요.
   */
  spotAt: ((x: number, y: number) => string | null) | null = null;
  private selectables: Selectable[] = [];
  /** 광선을 쏠 물체. 다른 물체 안에 든 것은 빼서 같은 것을 두 번 훑지 않아요. */
  private roots: THREE.Object3D[] = [];
  /** 누른 자리 */
  private press: { x: number; y: number; pointerId: number } | null = null;
  /** 방금 뗀 것이 끌기가 아니라 누르기였는지. 손가락이면 곧 touchend가 와요. */
  private tapped = false;
  /** 아직 살펴보지 않은 마지막 마우스 자리. 한 프레임에 한 번만 찾아요. */
  private moved: { x: number; y: number } | null = null;
  /** 마지막으로 살펴본 마우스 자리. 시점이 바뀌면 여기서 다시 찾아요. 벗어나거나 누르면 잊어요. */
  private rest: { x: number; y: number } | null = null;
  /** 마지막으로 시점이 바뀐 것을 봤을 때의 시점 */
  private readonly seenView = new THREE.Matrix4();
  private readonly seenLens = new THREE.Matrix4();
  /** 목록이 바뀌어서, 가만히 있는 마우스 아래를 다시 찾아야 하는지 */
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

  /**
   * 가리킬 수 있는 부품을 정해요. 앞에 적은 것이 먼저예요 (보드의 한 부분이 보드 전체보다 먼저).
   * occluders: 가리킬 수는 없지만 뒤의 것을 가리는 물체(점퍼선이 든 묶음). 그 위에서는 뒤의 부품 이름을 대지 않아요.
   */
  setSelectables(list: Selectable[], occluders: THREE.Object3D[] = []): void {
    this.selectables = list;
    this.changed = true;
    const all = new Set([...list.map((s) => s.object), ...occluders]);
    this.roots = [...all].filter((object) => !hasAncestorIn(object, all));
  }

  /**
   * 화면을 그릴 때마다 불러요 (시점이 정해진 뒤). 시점이나 가리킬 것의 목록이 바뀌었으면 마우스가 가만히 있어도
   * 그 아래의 부품이 달라지니까, 마지막 자리에서 다시 찾아요. 그래서 말풍선과 커서는 늘 지금 마우스 아래에 있는 것을 가리켜요.
   */
  refresh(): void {
    const { camera } = this;
    if (!this.changed && isStill(this.seenView, camera.matrixWorld) && this.seenLens.equals(camera.projectionMatrix)) return;
    this.changed = false;
    this.seenView.copy(camera.matrixWorld);
    this.seenLens.copy(camera.projectionMatrix);
    // 이번 프레임에 마우스도 움직였으면 look()이 곧 찾아요.
    if (this.rest && !this.frame) this.point(this.rest);
  }

  /** 수업이 바뀔 때 가리킬 수 있는 부품을 모두 지워요. */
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

  /** 화면의 한 자리(화면 좌표) 아래에 있는 부품. 누를 것은 그 자리에 찍힌 점이 먼저예요. */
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

  /** 한 자리 아래의 부품을 찾아서 커서를 맞추고 알려요. */
  private point(at: { x: number; y: number }): void {
    const found = this.pick(at.x, at.y);
    this.canvas.style.cursor = found.select === null ? '' : 'pointer';
    this.onHover?.(found.hover, at);
  }

  /** 올려 둔 것을 내려요 (말풍선이 사라져요). 살펴보려던 움직임과 마지막 자리도 버려요. */
  private drop(point: { x: number; y: number }): void {
    this.moved = null;
    this.rest = null;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.onHover?.(null, point);
  }

  private readonly onDown = (e: PointerEvent): void => {
    this.tapped = false;
    // 시점을 돌리는 조작은 그대로 두고, 제자리에서 떼는지만 지켜봐요.
    if (e.button === 0) this.press = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    // 아직 살펴보지 않은 움직임이 있었으면 커서만은 누른 자리에 맞춰 둬요 (끄는 동안 그대로 남아요).
    if (this.moved) this.canvas.style.cursor = this.pick(e.clientX, e.clientY).select === null ? '' : 'pointer';
    this.drop({ x: e.clientX, y: e.clientY });
  };

  private readonly onMove = (e: PointerEvent): void => {
    // 터치는 올리기가 없어요. 손가락을 움직이는 것은 시점을 돌리는 것뿐이에요.
    if (e.pointerType === 'touch') return;
    // 시점을 돌리는 동안에는 아무것도 가리키지 않아요.
    if (e.buttons) {
      this.drop({ x: e.clientX, y: e.clientY });
      return;
    }
    // 마우스는 한 프레임에도 여러 번 움직여요. 마지막 자리만 그릴 때 한 번 살펴봐요.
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

  /**
   * 손가락으로 톡 치면 카드가 뜬 다음(pointerup)에 브라우저가 mousedown과 click을 만들어요. 그 자리를 그때의 화면에서 다시 찾아서,
   * 방금 뜬 카드의 단추가 눌려요. 고르기는 이미 끝났으니 만들지 않게 해요.
   * 3D 화면을 누르면 초점이 풀리는 것은 mousedown이 하던 일이라 여기서 대신해요(그래야 이어서 누른 Space가 스케치를 실행해요).
   */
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

/**
 * 시점이 눈에 보이게 바뀌지 않았는지. 위에서 똑바로 내려다볼 때는 시점이 멈춘 뒤에도 값이 아주 조금씩(1e-13쯤) 떨려서,
 * 그것까지 바뀐 것으로 치면 프레임마다 다시 찾게 돼요. 마지막으로 바뀐 것을 봤을 때와 견주니까, 천천히 움직여도 쌓이면 다시 찾아요.
 */
function isStill(seen: THREE.Matrix4, now: THREE.Matrix4): boolean {
  // 숫자가 아닌 값(NaN)이 섞여도 그대로인 것으로 치지 않게, "허용하는 만큼 안"이 아니면 바뀐 것으로 봐요.
  for (let i = 0; i < 16; i += 1) if (!(Math.abs(seen.elements[i] - now.elements[i]) <= STILL)) return false;
  return true;
}

/** node가 root이거나 그 안에 있는지 */
function isInside(node: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = node; o; o = o.parent) if (o === root) return true;
  return false;
}

/** node와 그 위쪽(부모, 그 부모 …)이 모두 보이는지 */
export function isShown(node: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = node; o; o = o.parent) if (!o.visible) return false;
  return true;
}

/** node의 위쪽(부모, 그 부모 …)에 set에 든 물체가 있는지 */
function hasAncestorIn(node: THREE.Object3D, set: ReadonlySet<THREE.Object3D>): boolean {
  for (let o = node.parent; o; o = o.parent) if (set.has(o)) return true;
  return false;
}
