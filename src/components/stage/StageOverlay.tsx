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

export interface SimScene {
  parts: Record<string, THREE.Object3D>;
  wireAnchors: THREE.Vector3[];
  wires: THREE.Object3D[];
  wirePaths: THREE.Curve<THREE.Vector3>[];
  signals?: () => readonly WireSignal[];
}

type Inspected = Pick<Shape, 'info'> & Partial<Pick<Shape, 'box' | 'anchor'>>;

interface Shape {
  info: PartInfo;
  object: THREE.Object3D;
  box: THREE.Box3;
  anchor: THREE.Vector3;
  within?: THREE.Box3;
  keepOff?: THREE.Box3;
}

const BACKDROPS = new Set(['board', 'breadboard']);
const PIN_ROOM_SIZE = 9;
const COMPACT_BELOW_PX = 560;
const SHORT_BELOW_PX = 520;
const LONG_INTRO = 150;
const NO_WIRES: readonly WireInfo[] = [];

const POINTING_MARGIN = 1.2;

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
          within: box.clone().expandByScalar(POINTING_MARGIN),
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
    const anchor =
      info.id === 'board'
        ? new THREE.Vector3(box.min.x + size.x * 0.1, box.max.y, box.max.z - size.z * 0.1)
        : info.id === 'breadboard'
          ? new THREE.Vector3(box.max.x - size.x * 0.08, box.max.y, box.max.z - size.z * 0.12)
          : new THREE.Vector3(centre.x, box.max.y, centre.z);
    return [{ info, object, box, anchor }];
  });
}

function noteShape(stage: Stage, scene: SimScene, note: PartInfo): Shape | undefined {
  if (note.onBoard) return shapesOf(stage, scene, [note])[0];
  const i = scene.wires.findIndex((_, index) => wireId(index) === note.id);
  const object = scene.wires[i];
  return object?.visible ? { info: note, object, box: new THREE.Box3().setFromObject(object), anchor: scene.wireAnchors[i] } : undefined;
}

function findVisibleCodeButton({ key, nth }: CodeButton): HTMLElement | undefined {
  const button = document.querySelectorAll<HTMLElement>(`#code .code-param[data-param="${CSS.escape(key)}"]`)[nth];
  return button?.offsetParent ? button : undefined;
}

function listToggleUnfocusedBySafari(closedId: string): HTMLElement | null {
  return closedId === SMALL_LIST.id ? document.getElementById('small-parts-toggle') : null;
}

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
  overlayHost: HTMLElement;
  toolbarSlot: HTMLElement | null;
  parts: readonly PartInfo[];
  scene: SimScene;
  wiring: Wiring | undefined;
  labelMode: LabelMode;
  flowShown: boolean;
  values: Values;
  paramsByPart: Record<string, Param[]>;
  inspecting: Inspecting | null;
  running: boolean | null;
  onInspect(next: Inspecting | null): void;
  onChange(key: string, value: Value): void;
  onReset(keys: string[]): void;
  onToggleRun(): void;
}

export function StageOverlay({
  stage,
  overlayHost,
  toolbarSlot,
  parts,
  scene,
  wiring,
  labelMode,
  flowShown,
  values,
  paramsByPart,
  inspecting,
  running,
  onInspect,
  onChange,
  onReset,
  onToggleRun,
}: StageOverlayProps) {
  const shapes = useMemo(() => shapesOf(stage, scene, parts), [stage, scene, parts]);
  const wires = wiring?.wires ?? NO_WIRES;
  const listCardId = parts.some((part) => part.id === BOARD.id) ? BOARD.id : SMALL_LIST.id;
  const openId = inspecting?.part;
  const { inspected, isNote } = useMemo((): { inspected: Inspected | undefined; isNote: boolean } => {
    if (openId === SMALL_LIST.id) return { inspected: { info: SMALL_LIST }, isNote: false };
    const part = shapes.find((shape) => shape.info.id === openId);
    const note = openId && !part ? noteOf(openId, parts, wires) : null;
    return { inspected: part ?? (note ? noteShape(stage, scene, note) : undefined), isNote: Boolean(note) };
  }, [stage, scene, shapes, parts, wires, openId]);
  const noteWire = isNote ? wireOf(openId, wires) : undefined;
  const noteTarget = useMemo(
    () => (isNote && inspected?.anchor ? { at: inspected.anchor, outlineBox: inspected.info.onBoard ? inspected.box : undefined } : undefined),
    [isNote, inspected],
  );
  const card = useRef<HTMLElement>(null);
  const focusBeforeOpen = useRef<Element | null>(null);
  const codeButtonToRefocus = useRef<CodeButton | null>(null);
  const hostWidth = useWidth(overlayHost);
  const hostHeight = useHeight(overlayHost);
  const compact = hostWidth < COMPACT_BELOW_PX;
  const short = hostHeight < SHORT_BELOW_PX;

  const partRooms = useMemo(
    () => shapes.filter(({ info }) => !BACKDROPS.has(info.id) && !info.onBoard).map(({ box }) => box),
    [shapes],
  );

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
        occluder: info.onBoard ? object : undefined,
      })),
    [shapes],
  );
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);

  const wireItems = useMemo<Callout[]>(
    () =>
      wires.map((wire, i) => ({
        id: wireId(i),
        anchor: scene.wireAnchors[i] ?? stage.board.pin(wire.pin),
        title: wire.to,
        text: `${wire.colorName} 선. ${wire.note}`,
        wire: { color: wire.color, pinLabel: pinLabel(wire.pin), object: scene.wires[i] },
      })),
    [wires, scene, stage],
  );
  const partBoxesToAvoid = useMemo(
    () => [
      ...partRooms,
      ...wires.map((wire) =>
        new THREE.Box3().setFromCenterAndSize(stage.board.pin(wire.pin), new THREE.Vector3(PIN_ROOM_SIZE, PIN_ROOM_SIZE, PIN_ROOM_SIZE)),
      ),
    ],
    [partRooms, wires, stage],
  );
  const [pickedWire, setPickedWire] = useState<string | null>(null);
  const [hoveredWire, setHoveredWire] = useState<string | null>(null);
  const [hoveredRowWire, setHoveredRowWire] = useState<WireInfo | null>(null);
  const [introOpen, setIntroOpen] = useState(false);
  const wireMode = labelMode === 'wires' && wireItems.length > 0 && !inspected;
  const describedWire = wireOf(hoveredWire, wires) ?? wireOf(pickedWire, wires) ?? null;
  const markedWire = hoveredRowWire ?? noteWire ?? (wireMode ? describedWire : null);
  useEffect(() => {
    const pin = markedWire?.pin ?? null;
    stage.markPin(pin, pin ? pinLabel(pin) : '');
    return () => stage.markPin(null);
  }, [stage, markedWire]);

  const selectPart = useCallback((id: string) => onInspect({ part: id }), [onInspect]);

  const movingToCard = useRef(false);
  function moveToCard(next: Inspecting) {
    movingToCard.current = true;
    onInspect(next);
  }
  function showFirstOfKind(kind: string) {
    const [first] = BOARD_SMALL.find((part) => part.kind === kind)?.onBoard ?? [];
    if (first) moveToCard({ part: bodyId(first), back: { card: listCardId, kind } });
  }

  function close(by: ClosedBy) {
    const next = cardAfter(inspecting);
    if (next) return moveToCard(next);
    const focusInsideBeforeClosing = Boolean(card.current?.contains(document.activeElement));
    codeButtonToRefocus.current = returnButton({ by, focusInside: focusInsideBeforeClosing, opened: inspecting?.from ?? null });
    onInspect(null);
  }
  const closeFromEvent = useEffectEvent(close);

  useEffect(() => {
    const picks = shapes.map(({ info, object, within }) => ({ id: info.id, object, within }));
    const around = shapes.flatMap(({ info, object }) =>
      (info.areas ?? []).map((area) => ({
        id: bodyId(area.onBoard[0]),
        object,
        within: stage.board.bounds(area.onBoard).expandByScalar(POINTING_MARGIN),
      })),
    );
    const list = pointables({ bodies: stage.board.parts(), picks, board: stage.board.group, parts, around, wires: scene.wires });
    stage.pointer.setPointables(list, [stage.lessonGroup]);
    stage.pointer.onSelect = (id) => (id ? selectPart(id) : closeFromEvent('stage'));
    return () => {
      stage.pointer.setPointables([]);
      stage.pointer.onSelect = null;
    };
  }, [stage, scene, shapes, parts, selectPart]);

  const framedShape = isNote ? undefined : (inspected ?? (wireMode ? undefined : shapes.find((shape) => shape.info.id === hoveredPart)));
  const framed = framedShape?.box;
  const framedOnBoard = Boolean(framedShape?.info.onBoard);
  useEffect(() => {
    stage.markPart(framed ?? null, framedOnBoard);
    return () => stage.markPart(null);
  }, [stage, framed, framedOnBoard]);

  const inspectedId = inspected?.info.id;
  const insetApplied = useRef(false);
  const intro = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = overlayHost.parentElement;
    const toolbar = root?.querySelector<HTMLElement>('.stage-toolbar');
    const toggle = root?.querySelector<HTMLElement>('.panel-toggle');
    let introBottom = 0;
    const apply = () => {
      const el = inspectedId ? card.current : null;
      const inset: Inset = {
        bottom: toolbar ? overlayHost.clientHeight - toolbar.offsetTop + 4 : 0,
        right: toggle && toggle.offsetHeight > toggle.offsetWidth ? overlayHost.clientWidth - toggle.offsetLeft + 4 : 0,
      };
      if (el && compact) inset.top = el.offsetTop + el.offsetHeight + 6;
      else if (el) inset.left = el.offsetLeft + el.offsetWidth + 6;
      else if (intro.current) {
        if (!introBottom || !intro.current.querySelector('.wire-told')) introBottom = intro.current.offsetTop + intro.current.offsetHeight + 6;
        inset.top = introBottom;
      }
      stage.setInset(inset, !insetApplied.current);
      insetApplied.current = true;
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(overlayHost);
    if (toolbar) observer.observe(toolbar);
    if (inspectedId && card.current) observer.observe(card.current);
    if (intro.current) observer.observe(intro.current);
    return () => observer.disconnect();
  }, [stage, overlayHost, inspectedId, compact, wireMode]);
  useEffect(() => () => stage.setInset({}, true), [stage]);

  const inspectedBox = inspected?.box;
  const reveal = isNote && Boolean(inspected?.info.onBoard);
  const restoreView = useRef<(() => void) | null>(null);
  useEffect(function zoomOnNewCardNotNewBox() {
    if (!inspectedBox) return;
    restoreView.current ??= stage.remember();
    const zoomAfterInsetIsMeasured = () => stage.focus(inspectedBox, { maxZoom: compact ? 4 : 1.8, note: isNote, reveal });
    const id = requestAnimationFrame(zoomAfterInsetIsMeasured);
    return () => cancelAnimationFrame(id);
  }, [stage, compact, inspectedId]);
  const isZoomed = Boolean(inspectedBox);
  useEffect(() => {
    if (isZoomed) return;
    restoreView.current?.();
    restoreView.current = null;
  }, [isZoomed]);
  useEffect(
    () => () => {
      restoreView.current?.();
      restoreView.current = null;
    },
    [stage],
  );

  const open = Boolean(inspected);
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeFromEvent('escape');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const focusParamKey = inspecting?.from?.key;
  const pickedKind = inspecting?.pickedKind;
  useEffect(() => {
    if (!inspectedId) return;
    const moved = movingToCard.current;
    movingToCard.current = false;
    if (focusParamKey) {
      focusBeforeOpen.current = null;
      return;
    }
    if (!moved && !card.current?.contains(document.activeElement)) focusBeforeOpen.current = document.activeElement;
    const item = pickedKind ? card.current?.querySelector<HTMLElement>(`.small-parts [data-kind="${CSS.escape(pickedKind)}"]`) : null;
    item?.scrollIntoView({ block: 'nearest' });
    (item ?? card.current)?.focus({ preventScroll: true });
  }, [inspectedId, focusParamKey, pickedKind]);
  useEffect(() => {
    if (!inspectedId) return;
    return () => {
      queueMicrotask(() => {
        const button = codeButtonToRefocus.current;
        codeButtonToRefocus.current = null;
        if (document.getElementById('inspector')) return;
        if (!mounted.current) return;
        const focused = document.activeElement;
        if (focused && focused !== document.body) return;
        const code = button && findVisibleCodeButton(button);
        if (code) {
          const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          code.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
          code.focus({ preventScroll: true });
          return;
        }
        const back = focusBeforeOpen.current;
        const target =
          back instanceof HTMLElement && back.isConnected && back !== document.body
            ? back
            : (overlayHost.querySelector<HTMLElement>(`.callout[data-id="${CSS.escape(inspectedId)}"]`) ??
              overlayHost.querySelector<HTMLElement>(`.hotspot[data-id="${CSS.escape(inspectedId)}"]`) ??
              listToggleUnfocusedBySafari(inspectedId));
        target?.focus({ preventScroll: true });
        setHoveredPart(null);
        setHoveredWire(null);
      });
    };
  }, [inspectedId, overlayHost]);

  const blocked = useCallback((): Rect[] => {
    const main = overlayHost.parentElement;
    if (!main) return [];
    const origin = overlayHost.getBoundingClientRect();
    return [...main.querySelectorAll('.pin-readout, .stage-toolbar, .panel-toggle, .wire-intro')].flatMap((el) => {
      const r = el.getBoundingClientRect();
      return r.width && r.height ? [{ x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height }] : [];
    });
  }, [overlayHost]);

  const toggleWire = useCallback((id: string) => setPickedWire((now) => (now === id ? null : id)), []);
  const wireColors = useMemo(() => wires.map((wire) => wire.color), [wires]);

  const partWires = inspected ? wires.filter((wire) => inspected.info.id === 'board' || wire.part === inspected.info.id) : [];
  const params = inspected ? (paramsByPart[inspected.info.id] ?? []) : [];
  const isListOnly = inspectedId === SMALL_LIST.id;
  return (
    <>
      {flowShown && scene.signals && scene.wirePaths.length === wires.length && wires.length ? (
        <SignalLayer
          stage={stage}
          overlayHost={overlayHost}
          wires={scene.wires}
          paths={scene.wirePaths}
          colors={wireColors}
          signals={scene.signals}
        />
      ) : null}
      {wireMode ? (
        <>
          <div className="wire-intro" id="wire-intro" aria-live="polite" ref={intro}>
            {describedWire ? (
              <>
                <p className="wire-told" style={{ '--wire': describedWire.color } as CSSProperties}>
                  <span className="wire-pin">{pinLabel(describedWire.pin)}</span>
                  <span className="wire-line" aria-hidden="true" />
                  <b>{describedWire.to}</b>
                </p>
                <p>{`${describedWire.colorName} 선. ${describedWire.note}`}</p>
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
            overlayHost={overlayHost}
            items={wireItems}
            showCards
            briefCards={compact || short}
            selected={pickedWire}
            actionLabel="선 설명 보기"
            onSelect={toggleWire}
            onHover={setHoveredWire}
            blocked={blocked}
            partBoxesToAvoid={partBoxesToAvoid}
          />
        </>
      ) : (
        <CalloutLayer
          key="parts"
          stage={stage}
          overlayHost={overlayHost}
          items={partItems}
          showCards={labelMode === 'parts' && !inspected}
          briefCards={compact || short}
          selected={inspected?.info.id ?? null}
          actionLabel="자세히 보기"
          onSelect={selectPart}
          onHover={setHoveredPart}
          tetherFrom={card}
          noteTarget={noteTarget}
          blocked={blocked}
          wireAnchorsToAvoid={scene.wireAnchors}
        />
      )}
      {inspected ? (
        <Inspector
          key={inspected.info.id}
          ref={card}
          part={inspected.info}
          params={params}
          values={values}
          wires={partWires}
          focusParamKey={focusParamKey}
          refocusNonce={inspecting?.refocusNonce}
          running={isNote || isListOnly ? null : running}
          isNote={isNote}
          noteWire={noteWire}
          onChange={onChange}
          onReset={() => onReset(params.map((param) => param.key))}
          onZoom={compact || !inspectedBox ? undefined : () => stage.focus(inspectedBox, { note: isNote, reveal })}
          onOpenBoard={inspected.info.onBoard && isNote && listCardId === BOARD.id ? () => moveToCard({ part: BOARD.id }) : undefined}
          onToggleRun={onToggleRun}
          onClose={() => close('button')}
          onPointWire={setHoveredRowWire}
        >
          {inspectedId === listCardId ? <SmallPartList foldable={!isListOnly} initiallyOpen={Boolean(pickedKind)} onPick={showFirstOfKind} /> : null}
        </Inspector>
      ) : null}
      {toolbarSlot && listCardId === SMALL_LIST.id
        ? createPortal(
            <button
              type="button"
              id="small-parts-toggle"
              aria-expanded={isListOnly}
              aria-controls={isListOnly ? 'inspector' : undefined}
              onClick={() => (isListOnly ? close('button') : onInspect(cardAfter(inspecting) ?? { part: SMALL_LIST.id }))}
            >
              작은 부품
            </button>,
            toolbarSlot,
          )
        : null}
      <Tooltip stage={stage} overlayHost={overlayHost} parts={parts} wires={wires} inspectedId={inspected?.info.id ?? null} />
    </>
  );
}
