'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import * as THREE from 'three';
import { pinLabel, wireStart } from '@/circuit/pins';
import type { Param, PartInfo, Value, Values, WireInfo, Wiring } from '@/lessons/types';
import type { Rect } from '@/lib/callouts';
import type { LabelMode } from '@/lib/labels';
import type { Selectable } from '@/scene/pointer';
import type { Inset, Stage } from '@/scene/stage';
import { CalloutLayer, type Callout } from './CalloutLayer';
import { Inspector } from './Inspector';
import { StateDiagramPanel } from './StateDiagramPanel';

/** 3D 장면에 올라간 수업의 부품과 전선의 자리 */
export interface SimScene {
  parts: Record<string, THREE.Object3D>;
  /** 부품 id → 딸린 것까지 모두 담은 물체 (카드가 비킬 자리) */
  spans?: Record<string, THREE.Object3D>;
  wireAnchors: THREE.Vector3[];
}

/** 조작 카드로 보고 있는 부품. focus: 열자마자 초점을 줄 조절기 (nonce가 바뀌면 다시 가요) */
export interface Inspecting {
  part: string;
  focus?: string;
  nonce?: number;
}

interface Shape {
  info: PartInfo;
  object: THREE.Object3D;
  box: THREE.Box3;
  /** 딸린 것까지 모두 담은 자리. 카드가 이 자리를 비켜요. 없으면 box예요. */
  room?: THREE.Box3;
  /** 어느 카드도 덮지 말아야 할 자리 (서보의 각도판) */
  vital?: THREE.Box3;
  /** 조작 카드를 열 때 담을 부품의 자리 (보이지 않게 딸린 글자 자리까지). 없으면 box예요. */
  near?: THREE.Box3;
  /** 넓은 화면에서 조작 카드를 열 때 함께 보여 줄 자리 (그 부품을 움직이면 바뀌는 다른 부품까지). 없으면 near예요. */
  focus?: THREE.Box3;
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

/** 부품이 3D 화면에서 차지하는 자리를 구해요. 화면에 없는 부품은 빼요. */
function shapesOf(stage: Stage, scene: SimScene, parts: readonly PartInfo[]): Shape[] {
  const boardBox = new THREE.Box3().setFromObject(stage.board.group);
  return parts.flatMap((info): Shape[] => {
    if (info.onBoard) {
      const box = stage.board.bounds(info.onBoard);
      if (box.isEmpty()) return [];
      const centre = box.getCenter(new THREE.Vector3());
      return [
        {
          info,
          object: stage.board.group,
          box,
          anchor: new THREE.Vector3(centre.x, box.max.y, centre.z),
          within: box.clone().expandByScalar(1.2),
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
    // 카드가 비킬 자리: 딸린 것(자와 책, 가림판, 각도판)까지 모두
    const span = scene.spans?.[info.id];
    let room: THREE.Box3 | undefined;
    let vital: THREE.Box3 | undefined;
    if (span && span !== object) {
      span.updateWorldMatrix(true, true);
      room = new THREE.Box3().setFromObject(span);
      span.traverse((child) => {
        if (child.userData.vital) (vital ??= new THREE.Box3()).expandByObject(child);
      });
    }
    const centre = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    // 큰 바탕은 한가운데에 부품이 올라가 있어서, 앞쪽 귀퉁이 가까이에 점을 찍어요.
    // 보드는 왼쪽, 브레드보드는 오른쪽 귀퉁이라서 두 점이 서로 멀리 떨어져요.
    const anchor =
      info.id === 'board'
        ? new THREE.Vector3(box.min.x + size.x * 0.1, box.max.y, box.max.z - size.z * 0.1)
        : info.id === 'breadboard'
          ? freeCorner(
              [
                new THREE.Vector3(box.max.x - size.x * 0.08, box.max.y, box.max.z - size.z * 0.12),
                new THREE.Vector3(box.min.x + size.x * 0.08, box.max.y, box.max.z - size.z * 0.12),
              ],
              Object.entries(scene.spans ?? scene.parts).flatMap(([id, part]) => (id === info.id ? [] : [part])),
              box,
            )
          : ((object.userData.anchor as THREE.Vector3 | undefined)?.clone() ?? new THREE.Vector3(centre.x, box.max.y, centre.z));
    // 움직이면 다른 부품이 바뀌는 부품(시간 띠 → 신호등)은 카드를 열 때 그 부품도 화면에 남겨요.
    let near: THREE.Box3 | undefined;
    const reach = object.userData.reach as THREE.Mesh | undefined;
    if (reach) {
      reach.updateWorldMatrix(true, false);
      reach.geometry.computeBoundingBox();
      near = box.clone().union(reach.geometry.boundingBox!.clone().applyMatrix4(reach.matrixWorld));
    }
    let focus: THREE.Box3 | undefined;
    for (const id of (object.userData.focusWith as string[] | undefined) ?? []) {
      const other = scene.parts[id];
      if (other?.visible) (focus ??= (near ?? box).clone()).union(new THREE.Box3().setFromObject(other));
    }
    return [{ info, object, box, room, vital, near, focus, anchor }];
  });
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
  parts: readonly PartInfo[];
  scene: SimScene;
  /** 지금 보기의 배선. 점퍼선이 없으면 없어요. */
  wiring: Wiring | undefined;
  labels: LabelMode;
  values: Values;
  /** 부품 id → 그 부품을 조작하는 값 */
  controls: Record<string, Param[]>;
  inspecting: Inspecting | null;
  /** 스케치가 있는 수업이면 실행 상태, 없으면 null */
  running: boolean | null;
  /** 상태 전이도 판을 붙일지 (회로에 상태 전이도가 있는 수업) */
  diagram?: boolean;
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
  parts,
  scene,
  wiring,
  labels,
  values,
  controls,
  inspecting,
  running,
  diagram = false,
  onInspect,
  onChange,
  onReset,
  onToggleRun,
}: StageOverlayProps) {
  const shapes = useMemo(() => shapesOf(stage, scene, parts), [stage, scene, parts]);
  const shown = inspecting ? shapes.find((shape) => shape.info.id === inspecting.part) : undefined;
  const card = useRef<HTMLElement>(null);
  /** 조작 카드를 열기 전에 초점이 있던 곳. 닫으면 돌아가요. */
  const opener = useRef<Element | null>(null);
  const hostWidth = useWidth(host);
  const hostHeight = useHeight(host);
  const compact = hostWidth < COMPACT;
  // 3D 화면이 낮으면(태블릿 가로 화면) 설명 카드가 장면을 다 덮어요. 그때는 좁은 화면처럼 이름만 보여요.
  const short = hostHeight < SHORT;
  /** 상태 전이도 판: 옆으로 넓은 3D 화면에서는 왼쪽에, 그 밖에는 위쪽에 붙여요. 장면은 판을 비켜나요. */
  const panel = useRef<HTMLElement>(null);
  const panelDock: 'top' | 'left' = hostHeight && hostWidth / hostHeight > 1.45 ? 'left' : 'top';
  // 좁은 화면에서 실행하는 동안에는 핀 표시 아래로 밀린 판이 장면(문)을 덮어요. 그때는 한 줄로 접고, 단추로 펼 수 있어요.
  // 고른 값은 실행을 시작·멈추거나 화면 폭이 바뀌면 잊어요.
  const panelKey = `${Boolean(running)}:${compact}`;
  const [panelChoice, setPanelChoice] = useState<{ key: string; open: boolean } | null>(null);
  const panelFolded = !(panelChoice?.key === panelKey ? panelChoice.open : !(compact && running));

  /** 배선 카드가 되도록 덮지 않을 부품의 자리 (보드와 브레드보드, 보드 위의 부분은 빼요) */
  const partRooms = useMemo(
    // 몸통과 지켜봐야 할 표시(각도판)만 피해요. 자와 책 위에는 올라가도 돼요 (센서 앞이 넓게 막히지 않게).
    () =>
      shapes
        .filter(({ info }) => !BACKDROPS.has(info.id) && !info.onBoard)
        .flatMap(({ box, vital }) => (vital ? [box, vital] : [box])),
    [shapes],
  );

  // ── 부품 카드
  const partItems = useMemo<Callout[]>(
    () =>
      shapes.map(({ info, box, room, vital, anchor, keepOff, object }) => ({
        id: info.id,
        anchor,
        box: room ?? box,
        vital,
        backdrop: BACKDROPS.has(info.id),
        keepOff,
        title: info.name,
        text: info.about,
        icon: info.icon,
        // 보드 위의 한 부분은 보드의 다른 부분(헤더, 칩) 뒤로 숨을 수 있어요.
        occluder: info.onBoard ? object : undefined,
      })),
    [shapes],
  );
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);

  // ── 배선 카드: 전선이 가장 높이 지나는 곳에 점을 찍어요.
  const wireItems = useMemo<Callout[]>(
    () =>
      (wiring?.wires ?? []).flatMap((wire, i) => {
        // 보기를 바꾸는 사이에는 새 배선에 맞는 3D 전선이 아직 없을 수 있어요. 그때는 보드 핀을 가리키고,
        // 레일에서 시작하는 선은 가리킬 보드 핀이 없어서 잠깐 빼 둬요.
        const anchor = scene.wireAnchors[i] ?? (wire.source ? undefined : stage.board.pin(wire.pin));
        if (!anchor) return [];
        return [{ id: `wire:${i}`, anchor, title: wire.to, text: `${wire.colorName} 선. ${wire.note}`, wire: { color: wire.color, pin: wireStart(wire) } }];
      }),
    [wiring, scene, stage],
  );
  /** 배선 카드가 덮지 않을 자리: 부품, 그리고 선이 꽂히는 보드 핀 하나하나 (배선 보기는 어디에 꽂는지 보여 줘야 해요) */
  const wireShun = useMemo(
    () => [
      ...partRooms,
      ...(wiring?.wires ?? []).flatMap((wire) => {
        if (wire.source) return [];
        const pin = stage.board.pin(wire.pin);
        return pin ? [new THREE.Box3().setFromCenterAndSize(pin, new THREE.Vector3(PLUG, PLUG, PLUG))] : [];
      }),
    ],
    [partRooms, wiring, stage],
  );
  const [pickedWire, setPickedWire] = useState<string | null>(null);
  const [hoveredWire, setHoveredWire] = useState<string | null>(null);
  const [pointed, setPointed] = useState<WireInfo | null>(null);
  /** 긴 배선 안내를 펼쳤는지. 접어 두면 세 줄만 보여서 3D 화면을 덜 가려요. */
  const [introOpen, setIntroOpen] = useState(false);
  const wireMode = labels === 'wires' && wireItems.length > 0 && !shown;
  const wireOf = (id: string | null) => (id ? wiring?.wires[Number(id.slice(5))] : undefined);
  // 가리킬 핀: 조작 카드의 전선 줄이 먼저, 그다음 배선 카드(올린 것, 없으면 고른 것)
  const pointing = pointed ?? (wireMode ? (wireOf(hoveredWire) ?? wireOf(pickedWire)) : undefined) ?? null;
  useEffect(() => {
    // 레일에서 시작하는 선은 가리킬 보드 핀이 없어요.
    const pin = pointing && !pointing.source ? pointing.pin : null;
    stage.markPin(pin, pin ? pinLabel(pin) : '');
    return () => stage.markPin(null);
  }, [stage, pointing]);

  const selectPart = useCallback((id: string) => onInspect({ part: id }), [onInspect]);

  // ── 3D에서 부품을 직접 눌러 고르기. 빈 곳을 누르면 조작 카드를 닫아요.
  useEffect(() => {
    // 보드 위의 한 부분이 보드 전체보다 먼저 잡히게, 작은 것부터 적어요.
    const list: Selectable[] = [...shapes]
      .sort((a, b) => Number(Boolean(b.within)) - Number(Boolean(a.within)))
      .map(({ info, object, within }) => ({ id: info.id, object, within }));
    stage.pointer.setSelectables(list);
    stage.pointer.onSelect = (id) => (id ? selectPart(id) : onInspect(null));
    return () => {
      stage.pointer.setSelectables([]);
      stage.pointer.onSelect = null;
    };
  }, [stage, shapes, onInspect, selectPart]);

  // 고른 부품(없으면 카드에 올려 둔 부품)을 테두리로 둘러싸요.
  const framedShape = shown ?? (wireMode ? undefined : shapes.find((shape) => shape.info.id === hoveredPart));
  const framed = framedShape?.box;
  const framedOnBoard = Boolean(framedShape?.info.onBoard);
  useEffect(() => {
    stage.markPart(framed ?? null, framedOnBoard);
    return () => stage.markPart(null);
  }, [stage, framed, framedOnBoard]);

  // 3D 화면 위에 떠 있는 것(도구 막대, 패널 단추, 조작 카드)이 가린 만큼 장면이 비켜나요.
  // 그래서 고른 부품도, 나머지도 가려지지 않고 계속 보여요.
  const shownId = shown?.info.id;
  /** 옆으로 긴 부품(시간 띠)은 넓은 화면에서도 카드 아래의 자리에 보여요. 카드 오른쪽의 좁은 세로 자리보다 커요. */
  const shownWide = Boolean(shown?.object.userData.wide);
  const settled = useRef(false);
  // 좁은 화면에서 조작 카드를 연 동안에는 판을 감춰요. 핀 표시와 판과 카드가 쌓이면 장면이 남지 않아서요.
  // 그 대신 카드가 핀 표시 아래에서 시작해, 누르는 동안 핀(D7)과 서보 각도(D9)를 함께 봐요.
  const showPanel = diagram && !wireMode && !(compact && shownId);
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
      // 상태 전이도 판: 핀 표시(오른쪽 위)와 겹치면 그 아래로 내려요. 조작 카드는 판 아래에서 시작해요.
      const board = showPanel ? panel.current : null;
      if (board) {
        const readout = root?.querySelector<HTMLElement>('.pin-readout');
        const edge = compact ? 8 : 14;
        const clash = readout && readout.offsetHeight && board.offsetLeft + board.offsetWidth > readout.offsetLeft - 6;
        board.style.top = `${clash ? readout.offsetTop + readout.offsetHeight + 6 : edge}px`;
        host.style.setProperty('--card-top', `${board.offsetTop + board.offsetHeight + 6}px`);
      } else if (diagram && compact && el) {
        const readout = root?.querySelector<HTMLElement>('.pin-readout');
        if (readout?.offsetHeight) host.style.setProperty('--card-top', `${readout.offsetTop + readout.offsetHeight + 6}px`);
        else host.style.removeProperty('--card-top');
      } else host.style.removeProperty('--card-top');
      const inset: Inset = {
        bottom: toolbar ? host.clientHeight - toolbar.offsetTop + 4 : 0,
        // 패널 단추는 넓은 화면에서 오른쪽 가장자리에 세로로 서 있어요. 좁은 화면에서는 도구 막대 아래에 있어요.
        right: toggle && toggle.offsetHeight > toggle.offsetWidth ? host.clientWidth - toggle.offsetLeft + 4 : 0,
      };
      if (el && (compact || shownWide)) inset.top = el.offsetTop + el.offsetHeight + 6;
      else if (el) inset.left = el.offsetLeft + el.offsetWidth + 6;
      else if (intro.current) {
        if (!introBottom || !intro.current.querySelector('.wire-told')) introBottom = intro.current.offsetTop + intro.current.offsetHeight + 6;
        inset.top = introBottom;
      }
      else if (board && panelDock === 'left') inset.left = board.offsetLeft + board.offsetWidth + 6;
      else if (board) inset.top = board.offsetTop + board.offsetHeight + 6;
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
    if (showPanel && panel.current) observer.observe(panel.current);
    // 핀 표시는 실행한 뒤 핀이 쓰여야 자라요. 자라면 판이 그 아래로 내려가요.
    const readout = root?.querySelector<HTMLElement>('.pin-readout');
    if (diagram && readout) observer.observe(readout);
    return () => observer.disconnect();
  }, [stage, host, shownId, shownWide, compact, wireMode, diagram, showPanel, panelDock, running, panelFolded]);
  useEffect(() => () => stage.setInset({}, true), [stage]);

  // 조작 카드가 3D 화면의 한쪽을 덮어요. 남은 자리에 고른 부품을 크게 보여 주고, 닫으면 보던 시점으로 돌아가요.
  // 넓은 화면에서는 둘레의 부품도 함께 보이게 조금만 다가가요. 더 크게는 "여기로 확대"로 봐요.
  // 좁은 화면에서는 카드 아래 자리가 작아서, 함께 보여 줄 부품까지 담으면 고른 부품의 글자를 읽을 수 없어요.
  const shownBox = compact ? (shown?.near ?? shown?.box) : (shown?.focus ?? shown?.near ?? shown?.box);
  // 돌아갈 시점은 처음 카드를 열기 전의 것 하나만 기억해요. 카드를 연 채 다른 부품으로 바꿀 때마다 기억하면,
  // 앞 카드의 확대가 덜 풀린 시점을 기억해서 닫아도 전체 보기로 돌아오지 않아요.
  const home = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!shownBox) return;
    home.current ??= stage.remember();
    // 카드의 높이가 정해진 뒤(가려진 자리를 알린 뒤)에 다가가요.
    const id = requestAnimationFrame(() => stage.focus(shownBox, compact ? 4 : 1.8));
    return () => cancelAnimationFrame(id);
    // 부품이 바뀔 때만 다시 맞춰요. 상자는 값이 바뀔 때마다 새로 만들어져요.
  }, [stage, compact, shownId]);
  // 카드가 모두 닫히면(또는 3D 화면이 사라지면) 처음 카드를 열기 전의 시점으로 돌아가요.
  useEffect(() => {
    if (shownId) return;
    home.current?.();
    home.current = null;
  }, [shownId]);
  useEffect(
    () => () => {
      home.current?.();
      home.current = null;
    },
    [stage],
  );

  // Esc로 닫아요.
  const open = Boolean(shown);
  const close = useCallback(() => onInspect(null), [onInspect]);
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, close]);

  // 이 층이 화면에 있는지. 수업을 옮기면 이 층이 통째로 내려가고 새 수업의 층이 올라와요.
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // 열리면 조작 카드로 초점을 옮기고, 닫히면 열기 전에 있던 곳(없어졌으면 그 부품의 카드나 점)으로 돌려줘요.
  const focusKey = inspecting?.focus;
  useEffect(() => {
    if (!shownId) return;
    if (!card.current?.contains(document.activeElement)) opener.current = document.activeElement;
    if (!focusKey) card.current?.focus({ preventScroll: true });
  }, [shownId, focusKey]);
  useEffect(() => {
    if (!shownId) return;
    return () => {
      // 다른 부품으로 바꿔 보는 동안에는 초점을 옮기지 않아요.
      queueMicrotask(() => {
        if (document.getElementById('inspector')) return;
        // 카드를 연 채 수업을 옮겼으면 초점을 건드리지 않아요. 새 수업에 이름이 같은 부품이 있어도
        // 그 카드로 초점을 보내지 않아야, 옮긴 뒤의 Space가 그 카드를 여는 대신 스케치를 실행해요.
        if (!alive.current) return;
        // 닫히는 사이에 초점을 다른 곳에 뒀으면(보기 단추를 눌러 닫힘) 빼앗지 않아요.
        const now = document.activeElement;
        if (now && now !== document.body) return;
        const back = opener.current;
        const target =
          back instanceof HTMLElement && back.isConnected && back !== document.body
            ? back
            : (host.querySelector<HTMLElement>(`.callout[data-id="${CSS.escape(shownId)}"]`) ??
              host.querySelector<HTMLElement>(`.hotspot[data-id="${CSS.escape(shownId)}"]`));
        target?.focus({ preventScroll: true });
        // 초점이 돌아온 카드는 "올려 둔" 것이 아니에요. 테두리가 남으면 아직 고른 것처럼 보여서 지워요.
        setHoveredPart(null);
      });
    };
  }, [shownId, host]);

  /** 카드를 놓지 않을 자리: 핀 표시(오른쪽 위), 도구 막대(아래), 패널 손잡이(오른쪽), 배선 안내(왼쪽 위) */
  const blocked = useCallback((): Rect[] => {
    const main = host.parentElement;
    if (!main) return [];
    const origin = host.getBoundingClientRect();
    return [...main.querySelectorAll('.pin-readout, .stage-toolbar, .panel-toggle, .wire-intro, .state-panel')].flatMap((el) => {
      const r = el.getBoundingClientRect();
      return r.width && r.height ? [{ x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height }] : [];
    });
  }, [host]);

  const toggleWire = useCallback((id: string) => setPickedWire((now) => (now === id ? null : id)), []);

  const partWires = shown
    ? (wiring?.wires ?? []).filter((wire) => shown.info.id === 'board' || wire.part === shown.info.id)
    : [];
  const params = shown ? (controls[shown.info.id] ?? []) : [];
  // 배선 카드에 올리거나 고른 전선의 설명은 배선 안내 자리에 나와요. 카드 옆에 펴면 이웃한 카드를 가려서요.
  const told = wireOf(hoveredWire) ?? wireOf(pickedWire) ?? null;
  return (
    <>
      {wireMode ? (
        <>
          <div className="wire-intro" id="wire-intro" aria-live="polite" ref={intro}>
            {told ? (
              <>
                <p className="wire-told" style={{ '--wire': told.color } as CSSProperties}>
                  <span className="wire-pin">{wireStart(told)}</span>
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
          blocked={blocked}
          avoid={scene.wireAnchors}
        />
      )}
      {showPanel ? (
        <StateDiagramPanel
          ref={panel}
          folded={Boolean(shown) || panelFolded}
          dock={panelDock}
          onToggle={shown || !compact ? undefined : () => setPanelChoice({ key: panelKey, open: panelFolded })}
          params={controls.diagram}
          values={values}
          onChange={onChange}
        />
      ) : null}
      {shown ? (
        <Inspector
          key={shown.info.id}
          ref={card}
          part={shown.info}
          params={params}
          values={values}
          wires={partWires}
          focusKey={inspecting?.focus}
          nonce={inspecting?.nonce}
          running={running}
          onChange={onChange}
          onReset={() => onReset(params.map((param) => param.key))}
          // 좁은 화면은 카드를 열 때 이미 남은 자리에 맞춰 크게 다가가서, "여기로 확대"를 눌러도 달라지지 않아요.
          onZoom={compact ? undefined : () => stage.focus(shown.focus ?? shown.near ?? shown.box)}
          onToggleRun={onToggleRun}
          onClose={close}
          onPointWire={setPointed}
        />
      ) : null}
    </>
  );
}

/**
 * 후보 가운데 다른 부품이 올라앉지 않은 첫 자리. 모두 막혔으면 첫 자리예요.
 * 브레드보드 앞에 센서를 세워 둔 수업에서, 브레드보드의 점이 센서의 점 옆에 찍히지 않게 해요.
 */
function freeCorner(spots: THREE.Vector3[], others: THREE.Object3D[], ground: THREE.Box3): THREE.Vector3 {
  // 브레드보드에 꽂혀 그 안에 다 들어가는 부품은 세지 않아요. 바깥까지 나온 부품만 셉니다.
  const inside = (b: THREE.Box3) => b.min.x >= ground.min.x && b.max.x <= ground.max.x && b.min.z >= ground.min.z && b.max.z <= ground.max.z;
  const boxes = others
    .map((other) => new THREE.Box3().setFromObject(other))
    .filter((b) => !b.isEmpty() && !inside(b))
    .map((b) => {
      b.expandByScalar(8);
      // 앞쪽 위에서 내려다보니, 높이 선 부품은 바로 뒤의 자리까지 가려요.
      b.min.z -= b.max.y * 0.8;
      return b;
    });
  const free = spots.find((spot) => !boxes.some((b) => spot.x >= b.min.x && spot.x <= b.max.x && spot.z >= b.min.z && spot.z <= b.max.z));
  return free ?? spots[0];
}
