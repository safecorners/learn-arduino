'use client';

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import { pinLabel } from '@/circuit/pins';
import type { WireSignal } from '@/circuit/signals';
import { BOARD, BOARD_SMALL, SMALL_LIST } from '@/lessons/board-parts';
import type { Param, PartInfo, Value, Values, WireInfo, Wiring } from '@/lessons/types';
import type { Rect } from '@/lib/callouts';
import type { LabelMode } from '@/lib/labels';
import { cardAfter, returnButton, type ClosedBy, type CodeButton, type Inspecting } from '@/lib/return-focus';
import { bodyId, noteOf, pointables, wireId, wireOf } from '@/lib/tips';
import type { Inset, Stage } from '@/scene/stage';
import { CalloutLayer, type Callout } from './CalloutLayer';
import { Inspector } from './Inspector';
import { SignalLayer } from './SignalLayer';
import { SmallPartList } from './SmallPartList';
import { Tooltip } from './Tooltip';

/** 3D 장면에 올라간 수업의 부품과 전선의 자리 */
export interface SimScene {
  parts: Record<string, THREE.Object3D>;
  wireAnchors: THREE.Vector3[];
  /** 점퍼선의 3D 물체. wireAnchors와 같은 차례예요. */
  wires: THREE.Object3D[];
  /** 점퍼선이 지나는 곡선: wires와 같은 차례예요. 회로를 선언한 수업만 있어요. */
  wirePaths: THREE.Curve<THREE.Vector3>[];
  /** 점퍼선마다 지금의 신호(꼬리표, 흐름, 방향). 회로를 선언한 수업만 있어요. */
  signals?: () => readonly WireSignal[];
}

/** 카드로 보고 있는 것. 작은 부품의 목록은 3D 화면에 자리가 없어요. */
type Shown = Pick<Shape, 'info'> & Partial<Pick<Shape, 'box' | 'anchor'>>;

interface Shape {
  info: PartInfo;
  object: THREE.Object3D;
  box: THREE.Box3;
  /** 점을 찍을 자리 */
  anchor: THREE.Vector3;
  /** 보드 위의 한 부분이면, 닿은 점이 이 상자 안일 때만 골라요. */
  within?: THREE.Box3;
  /** 보드 위의 한 부분이면 보드 전체의 상자 */
  keepOff?: THREE.Box3;
}

/** 이름표가 올라와도 되는 큰 바탕 */
const BACKDROPS = new Set(['board', 'breadboard']);
/** 배선 카드가 비킬 보드 핀 둘레의 크기 */
const PLUG = 9;
/** 3D 화면이 이보다 좁으면(px) 카드 대신 점만 보여 줘요. */
const COMPACT = 560;
/** 3D 화면이 이보다 낮으면 설명 카드를 이름만 보여요 (px) */
const SHORT = 520;
/** 이보다 긴 배선 안내는 처음에 접어 둬요 (글자 수) */
const LONG_INTRO = 150;
/** 점퍼선이 없는 수업의 배선 */
const NO_WIRES: readonly WireInfo[] = [];

/** 보드 위의 한 부분을 가리킬 때 그 둘레에 두는 여유 (mm). 핀 줄 앞의 핀 번호가 적힌 자리도 그 부분으로 쳐요. */
const AROUND = 1.2;

/** 부품이 3D 화면에서 차지하는 자리를 구해요. 화면에 없는 부품은 빼요. */
function shapesOf(stage: Stage, scene: SimScene, parts: readonly PartInfo[]): Shape[] {
  const boardBox = new THREE.Box3().setFromObject(stage.board.group);
  return parts.flatMap((info): Shape[] => {
    if (info.onBoard) {
      const box = stage.board.bounds(info.onBoard);
      if (box.isEmpty()) return [];
      const centre = box.getCenter(new THREE.Vector3());
      const { x, z } = info.dotShift ?? { x: 0, z: 0 };
      return [
        {
          info,
          object: stage.board.group,
          box,
          anchor: new THREE.Vector3(centre.x + x, box.max.y, centre.z + z),
          within: box.clone().expandByScalar(AROUND),
          keepOff: boardBox,
        },
      ];
    }
    const object =
      info.id === 'board' ? stage.board.group : info.id === 'breadboard' ? stage.breadboard.group : scene.parts[info.id];
    if (!object || !object.visible) return [];
    object.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty()) return [];
    const centre = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    // 큰 바탕은 한가운데에 부품이 올라가 있어서, 앞쪽 귀퉁이 가까이에 점을 찍어요.
    // 보드는 왼쪽, 브레드보드는 오른쪽 귀퉁이라서 두 점이 서로 멀리 떨어져요.
    const anchor =
      info.id === 'board'
        ? new THREE.Vector3(box.min.x + size.x * 0.1, box.max.y, box.max.z - size.z * 0.1)
        : info.id === 'breadboard'
          ? new THREE.Vector3(box.max.x - size.x * 0.08, box.max.y, box.max.z - size.z * 0.12)
          : new THREE.Vector3(centre.x, box.max.y, centre.z);
    return [{ info, object, box, anchor }];
  });
}

/** 설명 카드로 보는 것이 3D 화면에서 차지하는 자리예요: 보드에 그린 부품 하나, 또는 점퍼선 (빼 둔 선은 자리가 없어요). */
function noteShape(stage: Stage, scene: SimScene, note: PartInfo): Shape | undefined {
  if (note.onBoard) return shapesOf(stage, scene, [note])[0];
  const i = scene.wires.findIndex((_, index) => wireId(index) === note.id);
  const object = scene.wires[i];
  return object?.visible ? { info: note, object, box: new THREE.Box3().setFromObject(object), anchor: scene.wireAnchors[i] } : undefined;
}

/** 코드에서 이 값 단추를 찾아요. 없어졌거나 수업 패널을 접어서 보이지 않으면 undefined예요. */
function findCodeButton({ key, nth }: CodeButton): HTMLElement | undefined {
  const button = document.querySelectorAll<HTMLElement>(`#code .code-param[data-param="${CSS.escape(key)}"]`)[nth];
  return button?.offsetParent ? button : undefined;
}

/** 3D 화면 위에 얹은 층의 너비를 따라가요. */
function useWidth(host: HTMLElement): number {
  return useSize(host, () => host.clientWidth);
}

function useHeight(host: HTMLElement): number {
  return useSize(host, () => host.clientHeight);
}

function useSize(host: HTMLElement, read: () => number): number {
  return useSyncExternalStore(
    useCallback(
      (notify: () => void) => {
        const observer = new ResizeObserver(notify);
        observer.observe(host);
        return () => observer.disconnect();
      },
      [host],
    ),
    read,
    () => 0,
  );
}

interface StageOverlayProps {
  stage: Stage;
  /** 3D 화면 위에 얹은 층 (Lab이 만든 .stage-overlay) */
  host: HTMLElement;
  /** 도구 막대에서 수업이 단추를 놓는 자리 (Lab이 만든 .toolbar-slot) */
  tools: HTMLElement | null;
  parts: readonly PartInfo[];
  scene: SimScene;
  /** 지금 보기의 배선. 점퍼선이 없으면 없어요. */
  wiring: Wiring | undefined;
  labels: LabelMode;
  /** 전류 흐름을 보여 줄지 (도구 막대의 "전류 흐름", F). 켜져 있으면 점퍼선에 신호 꼬리표가 붙어요. */
  flow: boolean;
  values: Values;
  /** 부품 id → 그 부품을 조작하는 값 */
  controls: Record<string, Param[]>;
  inspecting: Inspecting | null;
  /** 스케치가 있는 수업이면 실행 상태, 없으면 null */
  running: boolean | null;
  onInspect(next: Inspecting | null): void;
  onChange(key: string, value: Value): void;
  onReset(keys: string[]): void;
  onToggleRun(): void;
}

/**
 * 3D 화면 위에 얹는 것들: 부품 카드(또는 배선 카드)와 조작 카드.
 * 부품은 3D에서 직접 눌러도, 점이나 카드를 눌러도 골라져요.
 */
export function StageOverlay({
  stage,
  host,
  tools,
  parts,
  scene,
  wiring,
  labels,
  flow,
  values,
  controls,
  inspecting,
  running,
  onInspect,
  onChange,
  onReset,
  onToggleRun,
}: StageOverlayProps) {
  const shapes = useMemo(() => shapesOf(stage, scene, parts), [stage, scene, parts]);
  const wires = wiring?.wires ?? NO_WIRES;
  /** 작은 부품의 목록이 든 카드: "UNO 보드" 카드. 그 카드가 없는 수업(보드만 보는 수업)은 목록만 있는 카드예요. */
  const listHome = parts.some((part) => part.id === BOARD.id) ? BOARD.id : SMALL_LIST.id;
  // 보고 있는 것: 이 수업의 부품이거나(조작 카드), 카드가 없는 보드의 부품 하나나 점퍼선이거나(설명 카드), 작은 부품의 목록이에요.
  const openId = inspecting?.part;
  const { shown, isNote } = useMemo((): { shown: Shown | undefined; isNote: boolean } => {
    if (openId === SMALL_LIST.id) return { shown: { info: SMALL_LIST }, isNote: false };
    const part = shapes.find((shape) => shape.info.id === openId);
    const note = openId && !part ? noteOf(openId, parts, wires) : null;
    return { shown: part ?? (note ? noteShape(stage, scene, note) : undefined), isNote: Boolean(note) };
  }, [stage, scene, shapes, parts, wires, openId]);
  /** 설명 카드로 보고 있는 점퍼선 */
  const shownWire = isNote ? wireOf(openId, wires) : undefined;
  /** 설명 카드를 연 것의 자리와 둘레. 점퍼선은 길게 휘어서 둘레 대신 보드의 핀을 가리켜요. */
  const pinned = useMemo(
    () => (isNote && shown?.anchor ? { at: shown.anchor, outline: shown.info.onBoard ? shown.box : undefined } : undefined),
    [isNote, shown],
  );
  const card = useRef<HTMLElement>(null);
  /** 조작 카드를 열기 전에 초점이 있던 곳. 닫으면 돌아가요. 코드의 값 단추로 열었으면 비워 둬요. */
  const opener = useRef<Element | null>(null);
  /** 닫으면서 정해 둔, 초점을 돌려줄 값 단추 */
  const returnTo = useRef<CodeButton | null>(null);
  const hostWidth = useWidth(host);
  const hostHeight = useHeight(host);
  const compact = hostWidth < COMPACT;
  // 3D 화면이 낮으면(태블릿 가로 화면) 설명 카드가 장면을 다 덮어요. 그때는 좁은 화면처럼 이름만 보여요.
  const short = hostHeight < SHORT;

  /** 배선 카드가 되도록 덮지 않을 부품의 자리 (보드와 브레드보드, 보드 위의 부분은 빼요) */
  const partRooms = useMemo(
    () => shapes.filter(({ info }) => !BACKDROPS.has(info.id) && !info.onBoard).map(({ box }) => box),
    [shapes],
  );

  // ── 부품 카드
  const partItems = useMemo<Callout[]>(
    () =>
      shapes.map(({ info, box, anchor, keepOff, object }) => ({
        id: info.id,
        anchor,
        box,
        backdrop: BACKDROPS.has(info.id),
        keepOff,
        yields: info.yields,
        title: info.name,
        text: info.about ?? '',
        icon: info.icon,
        noDot: info.noDot,
        // 보드 위의 한 부분은 보드의 다른 부분(헤더, 칩) 뒤로 숨을 수 있어요.
        occluder: info.onBoard ? object : undefined,
      })),
    [shapes],
  );
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);

  // ── 배선 카드: 전선이 가장 높이 지나는 곳에 점을 찍어요.
  const wireItems = useMemo<Callout[]>(
    () =>
      wires.map((wire, i) => ({
        id: wireId(i),
        // 보기를 바꾸는 사이에는 새 배선에 맞는 3D 전선이 아직 없을 수 있어요. 그때는 보드 핀을 가리켜요.
        anchor: scene.wireAnchors[i] ?? stage.board.pin(wire.pin),
        title: wire.to,
        text: `${wire.colorName} 선. ${wire.note}`,
        wire: { color: wire.color, pin: pinLabel(wire.pin), object: scene.wires[i] },
      })),
    [wires, scene, stage],
  );
  /** 배선 카드가 덮지 않을 자리: 부품, 그리고 선이 꽂히는 보드 핀 하나하나 (배선 보기는 어디에 꽂는지 보여 줘야 해요) */
  const wireShun = useMemo(
    () => [
      ...partRooms,
      ...wires.map((wire) =>
        new THREE.Box3().setFromCenterAndSize(stage.board.pin(wire.pin), new THREE.Vector3(PLUG, PLUG, PLUG)),
      ),
    ],
    [partRooms, wires, stage],
  );
  const [pickedWire, setPickedWire] = useState<string | null>(null);
  const [hoveredWire, setHoveredWire] = useState<string | null>(null);
  const [pointed, setPointed] = useState<WireInfo | null>(null);
  /** 긴 배선 안내를 펼쳤는지. 접어 두면 세 줄만 보여서 3D 화면을 덜 가려요. */
  const [introOpen, setIntroOpen] = useState(false);
  const wireMode = labels === 'wires' && wireItems.length > 0 && !shown;
  // 배선 카드에 올리거나 고른 전선
  const told = wireOf(hoveredWire, wires) ?? wireOf(pickedWire, wires) ?? null;
  // 가리킬 핀: 조작 카드의 전선 줄이 먼저, 그다음 설명 카드를 연 점퍼선, 그다음 배선 카드
  const pointing = pointed ?? shownWire ?? (wireMode ? told : null);
  useEffect(() => {
    const pin = pointing?.pin ?? null;
    stage.markPin(pin, pin ? pinLabel(pin) : '');
    return () => stage.markPin(null);
  }, [stage, pointing]);

  const selectPart = useCallback((id: string) => onInspect({ part: id }), [onInspect]);

  /** 카드 안의 단추로 다른 카드로 옮겨 가요. 닫았을 때 돌아갈 곳은 첫 카드를 열기 전의 자리 그대로예요. */
  const moving = useRef(false);
  function moveTo(next: Inspecting) {
    moving.current = true;
    onInspect(next);
  }
  /** 목록에서 고른 종류의 첫 부품을 보여 줘요. */
  function pickSmall(kind: string) {
    const [first] = BOARD_SMALL.find((part) => part.kind === kind)?.onBoard ?? [];
    if (first) moveTo({ part: bodyId(first), back: { card: listHome, kind } });
  }

  /** 카드를 닫아요. 목록에서 연 설명 카드면 목록으로 돌아가요. 초점을 코드의 값 단추로 돌려줄지는 카드가 아직 있는 지금 정해 둬요. */
  function close(by: ClosedBy) {
    const next = cardAfter(inspecting);
    if (next) return moveTo(next);
    const focusInside = Boolean(card.current?.contains(document.activeElement));
    returnTo.current = returnButton({ by, focusInside, opened: inspecting?.from ?? null });
    onInspect(null);
  }
  const closeFromEvent = useEffectEvent(close);

  // ── 3D에서 부품을 직접 눌러 고르기. 빈 곳을 누르면 조작 카드를 닫아요.
  // 마우스를 올리면 말풍선이 뜨는 것도 여기서 정해요 (목록의 순서는 pointables()).
  useEffect(() => {
    const picks = shapes.map(({ info, object, within }) => ({ id: info.id, object, within }));
    // 설명이 구역마다 따로인 부분(디지털 핀의 두 줄)은 구역의 둘레에서도 그 구역의 말풍선이 뜨게 해요.
    const around = shapes.flatMap(({ info, object }) =>
      (info.areas ?? []).map((area) => ({
        id: bodyId(area.onBoard[0]),
        object,
        within: stage.board.bounds(area.onBoard).expandByScalar(AROUND),
      })),
    );
    // 수업의 부품 가운데 목록에 없는 것도 뒤의 부품을 가려요. 그 위에서는 뒤의 부품 이름을 대지 않아요.
    const list = pointables({ bodies: stage.board.parts(), picks, board: stage.board.group, parts, around, wires: scene.wires });
    stage.pointer.setSelectables(list, [stage.lessonGroup]);
    stage.pointer.onSelect = (id) => (id ? selectPart(id) : closeFromEvent('stage'));
    return () => {
      stage.pointer.setSelectables([]);
      stage.pointer.onSelect = null;
    };
  }, [stage, scene, shapes, parts, selectPart]);

  // 고른 부품(없으면 카드에 올려 둔 부품)을 테두리로 둘러싸요. 설명 카드를 연 것의 둘레는 CalloutLayer가 그려요.
  const framedShape = isNote ? undefined : (shown ?? (wireMode ? undefined : shapes.find((shape) => shape.info.id === hoveredPart)));
  const framed = framedShape?.box;
  const framedOnBoard = Boolean(framedShape?.info.onBoard);
  useEffect(() => {
    stage.markPart(framed ?? null, framedOnBoard);
    return () => stage.markPart(null);
  }, [stage, framed, framedOnBoard]);

  // 3D 화면 위에 떠 있는 것(도구 막대, 패널 단추, 조작 카드)이 가린 만큼 장면이 비켜나요.
  // 그래서 고른 부품도, 나머지도 가려지지 않고 계속 보여요.
  const shownId = shown?.info.id;
  const settled = useRef(false);
  /** 배선 안내. 배선 카드를 볼 때 왼쪽 위를 덮어서, 장면이 그 아래로 비켜나요. */
  const intro = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = host.parentElement;
    const toolbar = root?.querySelector<HTMLElement>('.stage-toolbar');
    const toggle = root?.querySelector<HTMLElement>('.panel-toggle');
    /** 배선 안내의 아래 끝. 선 설명으로 바뀌어 높이가 달라져도 시점은 그대로 둬요(바뀌면 올려 둔 카드가 포인터 밑에서 빠져나가요). */
    let introBottom = 0;
    const apply = () => {
      const el = shownId ? card.current : null;
      const inset: Inset = {
        bottom: toolbar ? host.clientHeight - toolbar.offsetTop + 4 : 0,
        // 패널 단추는 넓은 화면에서 오른쪽 가장자리에 세로로 서 있어요. 좁은 화면에서는 도구 막대 아래에 있어요.
        right: toggle && toggle.offsetHeight > toggle.offsetWidth ? host.clientWidth - toggle.offsetLeft + 4 : 0,
      };
      if (el && compact) inset.top = el.offsetTop + el.offsetHeight + 6;
      else if (el) inset.left = el.offsetLeft + el.offsetWidth + 6;
      else if (intro.current) {
        if (!introBottom || !intro.current.querySelector('.wire-told')) introBottom = intro.current.offsetTop + intro.current.offsetHeight + 6;
        inset.top = introBottom;
      }
      // 처음 한 번은 바로 맞추고, 그 뒤에 카드가 뜨고 닫힐 때는 부드럽게 옮겨요.
      stage.setInset(inset, !settled.current);
      settled.current = true;
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(host);
    if (toolbar) observer.observe(toolbar);
    if (shownId && card.current) observer.observe(card.current);
    if (intro.current) observer.observe(intro.current);
    return () => observer.disconnect();
  }, [stage, host, shownId, compact, wireMode]);
  useEffect(() => () => stage.setInset({}, true), [stage]);

  // 조작 카드가 3D 화면의 한쪽을 덮어요. 남은 자리에 고른 부품을 크게 보여 주고, 닫으면 보던 시점으로 돌아가요.
  // 넓은 화면에서는 둘레의 부품도 함께 보이게 조금만 다가가요. 더 크게는 "여기로 확대"로 봐요.
  const shownBox = shown?.box;
  // 보드의 작은 부품은 큰 부품 뒤에 숨어 있기도 해요. 그때는 보일 때까지 시점을 들어 올려요.
  const reveal = isNote && Boolean(shown?.info.onBoard);
  // 돌아갈 시점은 처음 카드를 열기 전의 것 하나만 기억해요. 카드를 연 채 다른 부품으로 바꿀 때마다 기억하면,
  // 앞 카드의 확대가 덜 풀린 시점을 기억해서 닫아도 전체 보기로 돌아오지 않아요.
  const home = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!shownBox) return;
    home.current ??= stage.remember();
    // 카드의 높이가 정해진 뒤(가려진 자리를 알린 뒤)에 다가가요.
    const id = requestAnimationFrame(() => stage.focus(shownBox, { most: compact ? 4 : 1.8, note: isNote, reveal }));
    return () => cancelAnimationFrame(id);
    // 부품이 바뀔 때만 다시 맞춰요. 상자는 값이 바뀔 때마다 새로 만들어져요.
  }, [stage, compact, shownId]);
  // 카드가 모두 닫히면(또는 3D 화면이 사라지면) 처음 카드를 열기 전의 시점으로 돌아가요.
  // 목록만 있는 카드로 돌아와도 같아요.
  const isFramed = Boolean(shownBox);
  useEffect(() => {
    if (isFramed) return;
    home.current?.();
    home.current = null;
  }, [isFramed]);
  useEffect(
    () => () => {
      home.current?.();
      home.current = null;
    },
    [stage],
  );

  // Esc로 닫아요.
  const open = Boolean(shown);
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeFromEvent('escape');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // 이 층이 화면에 있는지. 수업을 옮기면 이 층이 통째로 내려가고 새 수업의 층이 올라와요.
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // 열리면 조작 카드로 초점을 옮기고, 닫히면 열기 전에 있던 곳(없어졌으면 그 부품의 카드나 점)으로 돌려줘요.
  // 코드의 값 단추로 열었으면 Inspector가 이미 조절기에 초점을 줬어요. 돌아갈 단추는 닫을 때 returnTo에 정해요.
  // 목록으로 돌아왔으면 골랐던 항목에 초점을 줘요.
  const focusKey = inspecting?.from?.key;
  const at = inspecting?.at;
  useEffect(() => {
    if (!shownId) return;
    const moved = moving.current;
    moving.current = false;
    if (focusKey) {
      opener.current = null;
      return;
    }
    if (!moved && !card.current?.contains(document.activeElement)) opener.current = document.activeElement;
    const item = at ? card.current?.querySelector<HTMLElement>(`.small-parts [data-kind="${CSS.escape(at)}"]`) : null;
    item?.scrollIntoView({ block: 'nearest' });
    (item ?? card.current)?.focus({ preventScroll: true });
  }, [shownId, focusKey, at]);
  useEffect(() => {
    if (!shownId) return;
    return () => {
      // 다른 부품으로 바꿔 보는 동안에는 초점을 옮기지 않아요.
      queueMicrotask(() => {
        const button = returnTo.current;
        returnTo.current = null;
        if (document.getElementById('inspector')) return;
        // 카드를 연 채 수업을 옮겼으면 초점을 건드리지 않아요. 새 수업에 이름이 같은 부품이 있어도
        // 그 카드로 초점을 보내지 않아야, 옮긴 뒤의 Space가 그 카드를 여는 대신 스케치를 실행해요.
        if (!alive.current) return;
        // 닫히는 사이에 초점을 다른 곳에 뒀으면(보기 단추를 눌러 닫힘) 빼앗지 않아요.
        const now = document.activeElement;
        if (now && now !== document.body) return;
        const code = button && findCodeButton(button);
        if (code) {
          // 좁은 배치에서는 카드를 보느라 페이지가 위로 올라와 있어요. 단추가 보이는 곳으로 돌아가요.
          const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          code.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
          code.focus({ preventScroll: true });
          return;
        }
        const back = opener.current;
        const target =
          back instanceof HTMLElement && back.isConnected && back !== document.body
            ? back
            : (host.querySelector<HTMLElement>(`.callout[data-id="${CSS.escape(shownId)}"]`) ??
              host.querySelector<HTMLElement>(`.hotspot[data-id="${CSS.escape(shownId)}"]`) ??
              // 목록을 연 단추. Safari는 누른 단추에 초점을 주지 않아서, 연 것을 기억하지 못해요.
              (shownId === SMALL_LIST.id ? document.getElementById('small-parts-toggle') : null));
        target?.focus({ preventScroll: true });
        // 초점이 돌아온 카드는 "올려 둔" 것이 아니에요. 테두리가 남으면 아직 고른 것처럼 보여서 지워요.
        setHoveredPart(null);
        setHoveredWire(null);
      });
    };
  }, [shownId, host]);

  /** 카드를 놓지 않을 자리: 핀 표시(오른쪽 위), 도구 막대(아래), 패널 손잡이(오른쪽), 배선 안내(왼쪽 위) */
  const blocked = useCallback((): Rect[] => {
    const main = host.parentElement;
    if (!main) return [];
    const origin = host.getBoundingClientRect();
    return [...main.querySelectorAll('.pin-readout, .stage-toolbar, .panel-toggle, .wire-intro')].flatMap((el) => {
      const r = el.getBoundingClientRect();
      return r.width && r.height ? [{ x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height }] : [];
    });
  }, [host]);

  const toggleWire = useCallback((id: string) => setPickedWire((now) => (now === id ? null : id)), []);
  const wireColors = useMemo(() => wires.map((wire) => wire.color), [wires]);

  const partWires = shown ? wires.filter((wire) => shown.info.id === 'board' || wire.part === shown.info.id) : [];
  const params = shown ? (controls[shown.info.id] ?? []) : [];
  const shownList = shownId === SMALL_LIST.id;
  return (
    <>
      {/* 신호 꼬리표는 카드 아래에 깔아요. 카드를 피해 놓지만, 시점을 움직이는 동안에는 잠깐 겹칠 수 있어요. */}
      {flow && scene.signals && scene.wirePaths.length === wires.length && wires.length ? (
        <SignalLayer
          stage={stage}
          host={host}
          wires={scene.wires}
          paths={scene.wirePaths}
          colors={wireColors}
          signals={scene.signals}
        />
      ) : null}
      {wireMode ? (
        <>
          <div className="wire-intro" id="wire-intro" aria-live="polite" ref={intro}>
            {/* 배선 카드에 올리거나 고른 전선의 설명은 배선 안내 자리에 나와요. 카드 옆에 펴면 이웃한 카드를 가려서요. */}
            {told ? (
              <>
                <p className="wire-told" style={{ '--wire': told.color } as CSSProperties}>
                  <span className="wire-pin">{pinLabel(told.pin)}</span>
                  <span className="wire-line" aria-hidden="true" />
                  <b>{told.to}</b>
                </p>
                <p>{`${told.colorName} 선. ${told.note}`}</p>
              </>
            ) : (
              <>
                <b className="wire-intro-title">배선</b>
                <p id="wire-intro-text" className={wiring!.intro.length > LONG_INTRO && !introOpen ? 'is-folded' : undefined}>
                  {wiring!.intro}
                </p>
                {wiring!.intro.length > LONG_INTRO ? (
                  <button
                    type="button"
                    className="wire-intro-more"
                    aria-expanded={introOpen}
                    aria-controls="wire-intro-text"
                    onClick={() => setIntroOpen((open) => !open)}
                  >
                    {introOpen ? '접기' : '더 읽기'}
                  </button>
                ) : null}
                <p className="wire-intro-hint">선 카드를 누르면 그 선의 설명이 여기에 나와요.</p>
              </>
            )}
          </div>
          <CalloutLayer
            key="wires"
            stage={stage}
            host={host}
            items={wireItems}
            labels
            small={compact || short}
            selected={pickedWire}
            action="선 설명 보기"
            onSelect={toggleWire}
            onHover={setHoveredWire}
            blocked={blocked}
            shun={wireShun}
          />
        </>
      ) : (
        <CalloutLayer
          key="parts"
          stage={stage}
          host={host}
          items={partItems}
          // 조작 카드가 떠 있는 동안에는 카드를 숨기고 점만 남겨요.
          labels={labels === 'parts' && !shown}
          small={compact || short}
          selected={shown?.info.id ?? null}
          action="자세히 보기"
          onSelect={selectPart}
          onHover={setHoveredPart}
          tether={card}
          pinned={pinned}
          blocked={blocked}
          avoid={scene.wireAnchors}
        />
      )}
      {shown ? (
        <Inspector
          key={shown.info.id}
          ref={card}
          part={shown.info}
          params={params}
          values={values}
          wires={partWires}
          focusKey={focusKey}
          nonce={inspecting?.nonce}
          // 설명 카드와 목록은 무엇인지 알려 주기만 해요. 실행은 수업 패널과 조작 카드에서 해요.
          running={isNote || shownList ? null : running}
          isNote={isNote}
          ends={shownWire}
          onChange={onChange}
          onReset={() => onReset(params.map((param) => param.key))}
          // 좁은 화면은 카드를 열 때 이미 남은 자리에 맞춰 크게 다가가서, "여기로 확대"를 눌러도 달라지지 않아요.
          onZoom={compact || !shownBox ? undefined : () => stage.focus(shownBox, { note: isNote, reveal })}
          onOpenBoard={shown.info.onBoard && isNote && listHome === BOARD.id ? () => moveTo({ part: BOARD.id }) : undefined}
          onToggleRun={onToggleRun}
          onClose={() => close('button')}
          onPointWire={setPointed}
        >
          {shownId === listHome ? <SmallPartList foldable={!shownList} unfolded={Boolean(at)} onPick={pickSmall} /> : null}
        </Inspector>
      ) : null}
      {tools && listHome === SMALL_LIST.id
        ? createPortal(
            <button
              type="button"
              id="small-parts-toggle"
              aria-expanded={shownList}
              aria-controls={shownList ? 'inspector' : undefined}
              onClick={() => (shownList ? close('button') : onInspect(cardAfter(inspecting) ?? { part: SMALL_LIST.id }))}
            >
              작은 부품
            </button>,
            tools,
          )
        : null}
      <Tooltip stage={stage} host={host} parts={parts} wires={wires} inspected={shown?.info.id ?? null} />
    </>
  );
}
