import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { matchHit, matchHits, Pointer, type Pointable } from './pointer';

function boardAndLamp() {
  const board = new THREE.Group();
  const pcb = new THREE.Mesh();
  const crystal = new THREE.Group();
  const can = new THREE.Mesh();
  crystal.add(can);
  const usb = new THREE.Mesh();
  board.add(pcb, crystal, usb);
  const lamp = new THREE.Group();
  const bulb = new THREE.Mesh();
  lamp.add(bulb);
  const usbBox = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 10, 10));
  return { board, pcb, crystal, can, usb, lamp, bulb, usbBox };
}
const at = (x = 5, y = 5, z = 5) => new THREE.Vector3(x, y, z);

describe('광선이 닿은 곳에서 올린 것과 누를 것 찾기', () => {
  it('닿은 것이 없으면 둘 다 없어요', () => {
    const { board } = boardAndLamp();
    expect(matchHit([{ id: 'board', object: board }], null)).toEqual({ hover: null, select: null });
    expect(matchHit([{ id: 'board', object: board }], undefined)).toEqual({ hover: null, select: null });
  });

  it('목록에 없는 물체에 닿으면 둘 다 없어요', () => {
    const { board, bulb } = boardAndLamp();
    expect(matchHit([{ id: 'board', object: board }], { object: bulb, point: at() })).toEqual({ hover: null, select: null });
  });

  it('올리기는 목록의 첫 맞는 항목이에요', () => {
    const { board, crystal, can } = boardAndLamp();
    const list: Pointable[] = [
      { id: 'board:Y1', object: crystal, selectable: false },
      { id: 'board', object: board },
    ];
    expect(matchHit(list, { object: can, point: at() }).hover).toBe('board:Y1');
  });

  it('누르기는 올릴 수만 있는 항목을 건너뛴 첫 맞는 항목이에요 (회로 수업: 작은 부품을 누르면 보드)', () => {
    const { board, crystal, can, pcb } = boardAndLamp();
    const list: Pointable[] = [
      { id: 'board:Y1', object: crystal, selectable: false },
      { id: 'board', object: board },
    ];
    expect(matchHit(list, { object: can, point: at() })).toEqual({ hover: 'board:Y1', select: 'board' });
    expect(matchHit(list, { object: pcb, point: at() })).toEqual({ hover: 'board', select: 'board' });
  });

  it('올릴 수만 있는 항목만 맞으면 누를 것이 없어요 (보드만 보는 수업: 작은 부품과 기판)', () => {
    const { board, crystal, can, pcb, usb, usbBox } = boardAndLamp();
    const list: Pointable[] = [
      { id: 'board:Y1', object: crystal, selectable: false },
      { id: 'board:X2', object: usb, selectable: false },
      { id: 'board-usb', object: board, within: usbBox },
      { id: 'board', object: board, selectable: false },
    ];
    expect(matchHit(list, { object: can, point: at(50, 5, 5) })).toEqual({ hover: 'board:Y1', select: null });
    expect(matchHit(list, { object: pcb, point: at(50, 5, 5) })).toEqual({ hover: 'board', select: null });
  });

  it('카드가 있는 부분의 몸체는 몸체의 이름으로 올려지고, 누르면 그 부분이 골라져요', () => {
    const { board, crystal, usb, usbBox } = boardAndLamp();
    const list: Pointable[] = [
      { id: 'board:Y1', object: crystal, selectable: false },
      { id: 'board:X2', object: usb, selectable: false },
      { id: 'board-usb', object: board, within: usbBox },
      { id: 'board', object: board, selectable: false },
    ];
    expect(matchHit(list, { object: usb, point: at() })).toEqual({ hover: 'board:X2', select: 'board-usb' });
  });

  it('상자가 있는 항목은 닿은 점이 그 안일 때만 맞아요. 상자 밖의 기판은 보드예요', () => {
    const { board, pcb, usbBox } = boardAndLamp();
    const list: Pointable[] = [
      { id: 'board-usb', object: board, within: usbBox },
      { id: 'board', object: board, selectable: false },
    ];
    expect(matchHit(list, { object: pcb, point: at(9, 0, 9) })).toEqual({ hover: 'board-usb', select: 'board-usb' });
    expect(matchHit(list, { object: pcb, point: at(11, 0, 9) })).toEqual({ hover: 'board', select: null });
  });

  it('구역이 있는 부분(디지털 핀의 두 줄)은 둘레의 기판에서도 그 구역으로 올려지고, 누르면 그 부분이 골라져요. 구역이 겹치면 앞에 적은 구역이에요', () => {
    const { board, pcb } = boardAndLamp();
    const box = (from: number, to: number) => new THREE.Box3(new THREE.Vector3(from, 0, 0), new THREE.Vector3(to, 10, 10));
    const list: Pointable[] = [
      { id: 'board:IOH', object: board, within: box(0, 11), selectable: false },
      { id: 'board:IOL', object: board, within: box(9, 20), selectable: false },
      { id: 'board-digital', object: board, within: box(0, 20) },
      { id: 'board', object: board, selectable: false },
    ];
    expect(matchHit(list, { object: pcb, point: at(3, 0, 9) })).toEqual({ hover: 'board:IOH', select: 'board-digital' });
    expect(matchHit(list, { object: pcb, point: at(15, 0, 9) })).toEqual({ hover: 'board:IOL', select: 'board-digital' });
    expect(matchHit(list, { object: pcb, point: at(10, 0, 9) })).toEqual({ hover: 'board:IOH', select: 'board-digital' });
    expect(matchHit(list, { object: pcb, point: at(25, 0, 9) })).toEqual({ hover: 'board', select: null });
  });

  it('작은 부품이 큰 부분의 상자 안에 있어도 작은 부품의 이름이 먼저예요', () => {
    const { board, crystal, can, usbBox } = boardAndLamp();
    const list: Pointable[] = [
      { id: 'board:Y1', object: crystal, selectable: false },
      { id: 'board-usb', object: board, within: usbBox },
    ];
    expect(matchHit(list, { object: can, point: at() })).toEqual({ hover: 'board:Y1', select: 'board-usb' });
  });

  it('보드 밖의 장치는 그 장치로 올려지고 골라져요', () => {
    const { board, crystal, lamp, bulb } = boardAndLamp();
    const list: Pointable[] = [
      { id: 'board:Y1', object: crystal, selectable: false },
      { id: 'lamp', object: lamp },
      { id: 'board', object: board },
    ];
    expect(matchHit(list, { object: bulb, point: at() })).toEqual({ hover: 'lamp', select: 'lamp' });
  });
});

describe('광선이 지나간 곳들에서 올린 것과 누를 것 찾기', () => {
  function withUnlistedWire() {
    const s = boardAndLamp();
    const lesson = new THREE.Group();
    const wire = new THREE.Mesh();
    lesson.add(wire, s.lamp);
    const list: Pointable[] = [
      { id: 'board:Y1', object: s.crystal, selectable: false },
      { id: 'lamp', object: s.lamp },
      { id: 'board', object: s.board },
    ];
    return { ...s, lesson, wire, list };
  }
  const hit = (object: THREE.Object3D) => ({ object, point: at() });

  it('가리는 것이 없으면 가장 가까운 곳으로 정해요', () => {
    const { list, can, pcb } = withUnlistedWire();
    expect(matchHits(list, [hit(can), hit(pcb)])).toEqual({ hover: 'board:Y1', select: 'board' });
    expect(matchHits(list, [])).toEqual({ hover: null, select: null });
  });

  it('목록에 없는 것이 앞을 가리면 뒤의 부품 이름을 대지 않고, 누르기는 뒤의 부품이에요', () => {
    const { list, wire, can, pcb } = withUnlistedWire();
    expect(matchHits(list, [hit(wire), hit(can), hit(pcb)])).toEqual({ hover: null, select: 'board' });
    expect(matchHits(list, [hit(wire)])).toEqual({ hover: null, select: null });
  });

  it('부품이 점퍼선보다 앞에 있으면 그 부품이에요', () => {
    const { list, wire, bulb, pcb } = withUnlistedWire();
    expect(matchHits(list, [hit(bulb), hit(wire), hit(pcb)])).toEqual({ hover: 'lamp', select: 'lamp' });
  });

  it('점퍼선이 목록에 있으면 앞을 지나는 선이 올려지고 골라져요. 부품 뒤로 지나가거나 빼 둔 선은 아니에요', () => {
    const { list, wire, can, pcb } = withUnlistedWire();
    const all: Pointable[] = [...list, { id: 'wire:0', object: wire }];
    expect(matchHits(all, [hit(wire), hit(can), hit(pcb)])).toEqual({ hover: 'wire:0', select: 'wire:0' });
    expect(matchHits(all, [hit(pcb), hit(wire)])).toEqual({ hover: 'board', select: 'board' });
    wire.visible = false;
    expect(matchHits(all, [hit(wire), hit(pcb)])).toEqual({ hover: 'board', select: 'board' });
  });

  it('빼 둔 선처럼 숨긴 것은 가리지 않아요', () => {
    const { list, wire, can, pcb } = withUnlistedWire();
    wire.visible = false;
    expect(matchHits(list, [hit(wire), hit(can), hit(pcb)])).toEqual({ hover: 'board:Y1', select: 'board' });
  });

  it('숨긴 묶음 안의 것에 닿은 곳은 없는 것으로 쳐요 (다른 보기의 브레드보드)', () => {
    const { list, lamp, bulb, pcb } = withUnlistedWire();
    lamp.visible = false;
    expect(matchHits(list, [hit(bulb), hit(pcb)])).toEqual({ hover: 'board', select: 'board' });
  });
});

describe('Pointer: 마우스와 손가락으로 가리키기', () => {
  function rig() {
    const listeners = new Map<string, (e: unknown) => void>();
    const blur = vi.fn();
    const canvas = {
      style: { cursor: '' },
      ownerDocument: { activeElement: { blur } },
      addEventListener: (type: string, fn: (e: unknown) => void) => listeners.set(type, fn),
      removeEventListener: (type: string) => listeners.delete(type),
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }),
    };
    const camera = new THREE.OrthographicCamera(-200, 200, 200, -200, 1, 1000);
    camera.position.set(0, 500, 0);
    camera.up.set(0, 0, -1);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    const slab = (w: number, d: number, x: number, z: number, y: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 2, d));
      mesh.position.set(x, y, z);
      return mesh;
    };
    const board = new THREE.Group();
    const pcb = slab(200, 200, 0, 0, 0);
    const crystal = new THREE.Group();
    crystal.add(slab(20, 20, -50, -50, 4));
    board.add(pcb, crystal);
    const lesson = new THREE.Group();
    const lamp = new THREE.Group();
    lamp.add(slab(20, 20, 150, 0, 0));
    const wire = slab(200, 6, 0, 50, 10);
    lesson.add(lamp, wire);
    const root = new THREE.Group();
    root.add(board, lesson);
    root.updateMatrixWorld(true);

    const pointer = new Pointer(canvas as unknown as HTMLCanvasElement, camera);
    const hovers: (string | null)[] = [];
    const points: { x: number; y: number }[] = [];
    const selects: (string | null)[] = [];
    pointer.onHover = (id, point) => {
      hovers.push(id);
      points.push(point);
    };
    pointer.onSelect = (id) => selects.push(id);
    const fire = (type: string, x: number, y: number, more: Partial<PointerEvent> = {}) =>
      listeners.get(type)?.({ clientX: x, clientY: y, button: 0, buttons: 0, pointerId: 1, pointerType: 'mouse', ...more });
    const list = (boardSelects: boolean): Pointable[] => [
      { id: 'board:Y1', object: crystal, selectable: false },
      { id: 'lamp', object: lamp },
      boardSelects ? { id: 'board', object: board } : { id: 'board', object: board, selectable: false },
    ];
    return { pointer, canvas, camera, hovers, points, selects, fire, list, lesson, wire, listeners, blur };
  }
  const PCB = [250, 150] as const;
  const CRYSTAL = [150, 150] as const;
  const LAMP = [350, 200] as const;
  const EMPTY = [20, 380] as const;
  const WIRE = [250, 250] as const;

  let frames: (() => void)[] = [];
  const nextFrame = () => {
    const run = frames;
    frames = [];
    for (const fn of run) fn();
  };
  beforeEach(() => {
    frames = [];
    vi.stubGlobal('requestAnimationFrame', (fn: () => void) => frames.push(fn));
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      frames[id - 1] = () => {};
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('한 프레임에 여러 번 움직여도 마지막 자리에서 한 번만 찾아요', () => {
    const { pointer, fire, hovers, list } = rig();
    pointer.setPointables(list(true));
    for (const [x, y] of [EMPTY, PCB, LAMP, CRYSTAL]) fire('pointermove', x, y);
    expect(hovers).toEqual([]);
    nextFrame();
    expect(hovers).toEqual(['board:Y1']);
  });

  it('올릴 수만 있는 것은 커서를 바꾸지 않고, 누를 수 있는 것이 그 아래에 있으면 바꿔요', () => {
    const { pointer, fire, canvas, hovers, list } = rig();
    pointer.setPointables(list(false));
    fire('pointermove', ...CRYSTAL);
    nextFrame();
    expect([hovers.at(-1), canvas.style.cursor]).toEqual(['board:Y1', '']);
    fire('pointermove', ...LAMP);
    nextFrame();
    expect([hovers.at(-1), canvas.style.cursor]).toEqual(['lamp', 'pointer']);
    fire('pointermove', ...EMPTY);
    nextFrame();
    expect([hovers.at(-1), canvas.style.cursor]).toEqual([null, '']);

    pointer.setPointables(list(true));
    fire('pointermove', ...CRYSTAL);
    nextFrame();
    expect([hovers.at(-1), canvas.style.cursor]).toEqual(['board:Y1', 'pointer']);
  });

  it('올릴 수만 있는 것을 누르면 그 아래의 누를 수 있는 것이 골라져요 (없으면 빈 곳을 누른 것)', () => {
    const { pointer, fire, selects, list } = rig();
    pointer.setPointables(list(true));
    fire('pointerdown', ...CRYSTAL);
    fire('pointerup', ...CRYSTAL);
    expect(selects).toEqual(['board']);

    pointer.setPointables(list(false));
    fire('pointerdown', ...CRYSTAL);
    fire('pointerup', ...CRYSTAL);
    fire('pointerdown', ...LAMP);
    fire('pointerup', ...LAMP);
    expect(selects).toEqual(['board', null, 'lamp']);
  });

  it('끌고 나서 떼면 고르지 않아요', () => {
    const { pointer, fire, selects, list } = rig();
    pointer.setPointables(list(true));
    fire('pointerdown', ...PCB);
    fire('pointerup', PCB[0] + 30, PCB[1]);
    expect(selects).toEqual([]);
  });

  it('점이 있는 자리를 누르면 3D에서 닿은 것보다 그 점의 부품이 먼저예요. 올린 것과 점이 없는 자리는 3D에서 닿은 그대로예요', () => {
    const { pointer, fire, canvas, hovers, selects, list } = rig();
    pointer.setPointables(list(false));
    pointer.spotAt = (x, y) => (x === PCB[0] && y === PCB[1] ? 'lamp' : null);
    fire('pointermove', ...PCB);
    nextFrame();
    expect([hovers.at(-1), canvas.style.cursor]).toEqual(['board', 'pointer']);
    fire('pointerdown', ...PCB);
    fire('pointerup', ...PCB);
    expect(selects).toEqual(['lamp']);
    fire('pointermove', ...CRYSTAL);
    nextFrame();
    expect([hovers.at(-1), canvas.style.cursor]).toEqual(['board:Y1', '']);
    fire('pointerdown', ...CRYSTAL);
    fire('pointerup', ...CRYSTAL);
    expect(selects).toEqual(['lamp', null]);
  });

  it('점은 3D 화면 안의 자리로 물어요 (3D 화면이 목록과 위쪽 바만큼 밀려 있어도)', () => {
    const { pointer, fire, canvas, selects, list } = rig();
    canvas.getBoundingClientRect = () => ({ left: 240, top: 56, width: 400, height: 400 });
    pointer.setPointables(list(true));
    const asked: [number, number][] = [];
    pointer.spotAt = (x, y) => {
      asked.push([x, y]);
      return 'lamp';
    };
    fire('pointerdown', 240 + PCB[0], 56 + PCB[1]);
    fire('pointerup', 240 + PCB[0], 56 + PCB[1]);
    expect(asked).toEqual([[...PCB]]);
    expect(selects).toEqual(['lamp']);
  });

  it('점 위에서 시작해도 끌면 고르지 않아요', () => {
    const { pointer, fire, selects, list } = rig();
    pointer.setPointables(list(true));
    pointer.spotAt = () => 'lamp';
    fire('pointerdown', ...PCB);
    fire('pointerup', PCB[0] + 30, PCB[1]);
    expect(selects).toEqual([]);
  });

  it('누르거나, 끌거나, 벗어나면 올린 것이 없어져요', () => {
    const { pointer, fire, hovers, list } = rig();
    pointer.setPointables(list(true));
    fire('pointermove', ...PCB);
    nextFrame();
    fire('pointerdown', ...PCB);
    expect(hovers).toEqual(['board', null]);
    fire('pointermove', PCB[0] + 10, PCB[1], { buttons: 1 });
    nextFrame();
    expect(hovers).toEqual(['board', null, null]);
    fire('pointerup', PCB[0] + 10, PCB[1]);
    fire('pointermove', ...PCB);
    nextFrame();
    fire('pointerleave', 0, 0);
    expect(hovers).toEqual(['board', null, null, 'board', null]);
  });

  it('살펴보기 전에 누르면 그 움직임은 버리고(누른 뒤에 말풍선이 뜨지 않아요) 커서는 누른 자리에 맞춰요', () => {
    const { pointer, fire, hovers, canvas, list } = rig();
    pointer.setPointables(list(true));
    fire('pointermove', ...PCB);
    nextFrame();
    expect(canvas.style.cursor).toBe('pointer');
    fire('pointermove', ...EMPTY);
    fire('pointerdown', ...EMPTY);
    nextFrame();
    expect(hovers).toEqual(['board', null]);
    expect(canvas.style.cursor).toBe('');
  });

  it('터치는 올리기로 치지 않아요. 톡 치면 고르기만 해요', () => {
    const { pointer, fire, hovers, selects, list } = rig();
    pointer.setPointables(list(true));
    const touch = { pointerType: 'touch' } as const;
    fire('pointermove', ...PCB, touch);
    nextFrame();
    expect(hovers).toEqual([]);
    fire('pointerdown', ...LAMP, touch);
    fire('pointerup', ...LAMP, touch);
    nextFrame();
    expect(hovers.every((id) => id === null)).toBe(true);
    expect(selects).toEqual(['lamp']);
  });

  it('손가락으로 톡 치면 떼는 순간에 고르고 뒤따르는 click을 막아요 (방금 뜬 카드의 단추가 눌리지 않게). 초점은 전처럼 풀어요', () => {
    const { pointer, fire, selects, list, blur } = rig();
    pointer.setPointables(list(true));
    const touch = { pointerType: 'touch' } as const;
    const preventDefault = vi.fn();
    fire('pointerdown', ...LAMP, touch);
    fire('pointerup', ...LAMP, touch);
    expect(selects).toEqual(['lamp']);
    expect(blur).not.toHaveBeenCalled();
    fire('touchend', ...LAMP, { preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(blur).toHaveBeenCalledOnce();
    expect(selects).toEqual(['lamp']);
  });

  it('끌었거나 브라우저가 손가락을 가져간(pointercancel) 뒤의 touchend는 막지 않아요. 앞서 톡 친 것이나 마우스로 누른 것이 남아 있지도 않아요', () => {
    const { pointer, fire, selects, list, blur } = rig();
    pointer.setPointables(list(true));
    const touch = { pointerType: 'touch' } as const;
    const preventDefault = vi.fn();
    fire('pointerdown', ...PCB);
    fire('pointerup', ...PCB);
    fire('pointerdown', ...PCB, touch);
    fire('pointerup', PCB[0] + 30, PCB[1], touch);
    fire('touchend', PCB[0] + 30, PCB[1], { preventDefault });
    fire('pointerdown', ...PCB, touch);
    fire('pointercancel', ...PCB, touch);
    fire('touchend', ...PCB, { preventDefault });
    expect(preventDefault).not.toHaveBeenCalled();
    expect(blur).not.toHaveBeenCalled();
    expect(selects).toEqual(['board']);
  });

  it('시점이 바뀌면 마우스가 가만히 있어도 그 자리에서 다시 찾아요. 그대로면 찾지 않고, 장면이 화면 밖으로 나가면 내려요', () => {
    const { pointer, fire, camera, hovers, canvas, list } = rig();
    pointer.setPointables(list(true));
    pointer.refresh();
    fire('pointermove', ...CRYSTAL);
    nextFrame();
    expect(hovers).toEqual(['board:Y1']);
    pointer.refresh();
    pointer.refresh();
    expect(hovers).toEqual(['board:Y1']);
    camera.position.x -= 30;
    camera.updateMatrixWorld();
    pointer.refresh();
    expect(hovers).toEqual(['board:Y1', 'board']);
    camera.position.x += 30;
    camera.updateMatrixWorld();
    pointer.refresh();
    expect(hovers).toEqual(['board:Y1', 'board', 'board:Y1']);
    camera.position.x += 400;
    camera.updateMatrixWorld();
    pointer.refresh();
    expect([hovers.at(-1), canvas.style.cursor]).toEqual([null, '']);
  });

  it('알릴 때 마우스의 자리도 함께 알려요 (시점이 바뀌어 다시 찾을 때도 그 자리)', () => {
    const { pointer, fire, camera, points, list } = rig();
    pointer.setPointables(list(true));
    pointer.refresh();
    fire('pointermove', ...PCB);
    fire('pointermove', ...CRYSTAL);
    nextFrame();
    expect(points).toEqual([{ x: CRYSTAL[0], y: CRYSTAL[1] }]);
    camera.position.x -= 30;
    camera.updateMatrixWorld();
    pointer.refresh();
    expect(points).toEqual([
      { x: CRYSTAL[0], y: CRYSTAL[1] },
      { x: CRYSTAL[0], y: CRYSTAL[1] },
    ]);
  });

  it('확대만 해도 (시점의 자리는 그대로) 다시 찾아요', () => {
    const { pointer, fire, camera, hovers, list } = rig();
    pointer.setPointables(list(true));
    pointer.refresh();
    fire('pointermove', ...CRYSTAL);
    nextFrame();
    expect(hovers).toEqual(['board:Y1']);
    camera.zoom = 2;
    camera.updateProjectionMatrix();
    pointer.refresh();
    expect(hovers).toEqual(['board:Y1', 'board']);
  });

  it('마우스도 움직이고 시점도 바뀐 프레임에는 마우스의 새 자리에서 한 번만 찾아요', () => {
    const { pointer, fire, camera, hovers, list } = rig();
    pointer.setPointables(list(true));
    pointer.refresh();
    fire('pointermove', ...CRYSTAL);
    nextFrame();
    fire('pointermove', ...LAMP);
    camera.position.x -= 30;
    camera.updateMatrixWorld();
    pointer.refresh();
    expect(hovers).toEqual(['board:Y1']);
    nextFrame();
    expect(hovers).toEqual(['board:Y1', null]);
    pointer.refresh();
    expect(hovers).toEqual(['board:Y1', null]);
  });

  it('눈에 보이지 않는 시점의 떨림은 바뀐 것으로 치지 않아요. 한쪽으로 쌓이면 다시 찾아요', () => {
    const { pointer, fire, camera, hovers, list } = rig();
    pointer.setPointables(list(true));
    pointer.refresh();
    fire('pointermove', ...CRYSTAL);
    nextFrame();
    for (let i = 0; i < 1000; i += 1) {
      camera.position.x += i % 2 ? 1e-9 : -1e-9;
      camera.updateMatrixWorld();
      pointer.refresh();
    }
    expect(hovers).toEqual(['board:Y1']);
    const stepWithinTolerance = 4e-7;
    for (let i = 0; i < 100; i += 1) {
      camera.position.x -= stepWithinTolerance;
      camera.updateMatrixWorld();
      pointer.refresh();
    }
    expect(hovers.length).toBeGreaterThan(10);
    expect(hovers.length).toBeLessThan(60);
  });

  it('벗어났거나 누른 뒤에는 시점이 바뀌어도 찾지 않아요', () => {
    const { pointer, fire, camera, hovers, list } = rig();
    pointer.setPointables(list(true));
    pointer.refresh();
    fire('pointermove', ...CRYSTAL);
    nextFrame();
    fire('pointerleave', 0, 0);
    camera.position.x -= 30;
    camera.updateMatrixWorld();
    pointer.refresh();
    expect(hovers).toEqual(['board:Y1', null]);

    fire('pointermove', ...CRYSTAL);
    nextFrame();
    fire('pointerdown', ...CRYSTAL);
    camera.position.x -= 10;
    camera.updateMatrixWorld();
    pointer.refresh();
    expect(hovers).toEqual(['board:Y1', null, 'board', null]);
  });

  it('가리킬 것의 목록이 바뀌면 마우스도 시점도 가만히 있어도 다음 그림에서 한 번 다시 찾아요 (벗어난 뒤에는 찾지 않아요)', () => {
    const { pointer, fire, hovers, canvas, list } = rig();
    pointer.setPointables(list(false));
    pointer.refresh();
    fire('pointermove', ...CRYSTAL);
    nextFrame();
    expect([hovers.at(-1), canvas.style.cursor]).toEqual(['board:Y1', '']);
    pointer.setPointables([]);
    pointer.setPointables(list(true).slice(1));
    expect(hovers).toEqual(['board:Y1']);
    pointer.refresh();
    pointer.refresh();
    expect(hovers).toEqual(['board:Y1', 'board']);
    expect(canvas.style.cursor).toBe('pointer');
    fire('pointerleave', 0, 0);
    pointer.setPointables(list(true));
    pointer.refresh();
    expect(hovers).toEqual(['board:Y1', 'board', null]);
  });

  it('선을 가로질러도 올린 것이 없어지는 때가 없어요. 빼 둔 선은 가리키지 못해요', () => {
    const { pointer, fire, hovers, selects, list, wire } = rig();
    pointer.setPointables([...list(true), { id: 'wire:0', object: wire }]);
    for (let y = WIRE[1] - 12; y <= WIRE[1] + 12; y += 1) {
      fire('pointermove', WIRE[0], y);
      nextFrame();
    }
    expect(hovers.filter((id, i) => id !== hovers[i - 1])).toEqual(['board', 'wire:0', 'board']);
    fire('pointerdown', ...WIRE);
    fire('pointerup', ...WIRE);
    wire.visible = false;
    fire('pointerdown', ...WIRE);
    fire('pointerup', ...WIRE);
    expect(selects).toEqual(['wire:0', 'board']);
  });

  it('가릴 뿐인 것(목록에 없는 것) 위에서는 뒤의 부품 이름을 대지 않고, 누르면 뒤의 부품이 골라져요. 가리는 묶음 안의 장치는 그대로 가리켜요', () => {
    const { pointer, fire, hovers, selects, canvas, list, lesson, wire } = rig();
    pointer.setPointables(list(true), [lesson]);
    fire('pointermove', ...WIRE);
    nextFrame();
    expect([hovers.at(-1), canvas.style.cursor]).toEqual([null, 'pointer']);
    fire('pointerdown', ...WIRE);
    fire('pointerup', ...WIRE);
    expect(selects).toEqual(['board']);
    wire.visible = false;
    fire('pointermove', ...WIRE);
    nextFrame();
    expect(hovers.at(-1)).toBe('board');
    fire('pointermove', ...LAMP);
    nextFrame();
    expect(hovers.at(-1)).toBe('lamp');
  });

  it('수업을 치우면 가리킬 것도, 누르던 것도, 커서도 없어져요', () => {
    const { pointer, fire, hovers, selects, canvas, list } = rig();
    pointer.setPointables(list(true));
    fire('pointermove', ...LAMP);
    nextFrame();
    expect([hovers.at(-1), canvas.style.cursor]).toEqual(['lamp', 'pointer']);
    fire('pointerdown', ...LAMP);
    pointer.clear();
    expect(canvas.style.cursor).toBe('');
    fire('pointerup', ...LAMP);
    expect(selects).toEqual([]);
    fire('pointermove', ...LAMP);
    nextFrame();
    expect([hovers.at(-1), canvas.style.cursor]).toEqual([null, '']);
    fire('pointerdown', ...LAMP);
    fire('pointerup', ...LAMP);
    expect(selects).toEqual([null]);
  });

  it('누른 손가락이 아닌 것을 떼거나, 누르기가 취소되면 고르지 않아요 (다른 손가락의 취소는 상관없어요)', () => {
    const { pointer, fire, selects, list } = rig();
    pointer.setPointables(list(true));
    fire('pointerdown', ...LAMP, { pointerId: 1 });
    fire('pointerup', ...LAMP, { pointerId: 2 });
    expect(selects).toEqual([]);
    fire('pointercancel', ...LAMP, { pointerId: 2 });
    fire('pointerup', ...LAMP, { pointerId: 1 });
    expect(selects).toEqual(['lamp']);
    fire('pointerdown', ...LAMP, { pointerId: 1 });
    fire('pointercancel', ...LAMP, { pointerId: 1 });
    fire('pointerup', ...LAMP, { pointerId: 1 });
    expect(selects).toEqual(['lamp']);
  });

  it('치우면 이벤트를 더 듣지 않고 올린 것을 내려요', () => {
    const { pointer, fire, hovers, listeners, list } = rig();
    pointer.setPointables(list(true));
    fire('pointermove', ...PCB);
    nextFrame();
    const seen: (string | null)[] = [];
    pointer.onHover = (id) => seen.push(id);
    pointer.dispose();
    expect(seen).toEqual([null]);
    expect(listeners.size).toBe(0);
    expect(hovers).toEqual(['board']);
  });
});
