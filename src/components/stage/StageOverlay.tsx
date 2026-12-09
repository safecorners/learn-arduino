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

/** 3D 장면에 올라간 수업의 부품과 전선의 자리 */
export interface SimScene {
  parts: Record<string, THREE.Object3D>;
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
  /** 점을 찍을 자리 */
  anchor: THREE.Vector3;
  /** 보드 위의 한 부분이면, 닿은 점이 이 상자 안일 때만 골라요. */
  within?: THREE.Box3;
  /** 보드 위의 한 부분이면 보드 전체의 상자 */
  keepOff?: THREE.Box3;
}

/** 이름표가 올라와도 되는 큰 바탕 */
const BACKDROPS = new Set(['board', 'breadboard']);
/** 3D 화면이 이보다 좁으면(px) 카드 대신 점만 보여 줘요. */
const COMPACT = 560;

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
    // 점은 부품 몸통에 찍어요. 카드가 비켜야 할 자리로만 넣은 상자(userData.room, 서보의 각도판)는 빼요.
    const solid = new THREE.Box3();
    object.traverse((child) => {
      if (child instanceof THREE.Mesh && !child.userData.room && !isInRoom(child)) solid.expandByObject(child, false);
    });
    const centre = (solid.isEmpty() ? box : solid).getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    // 큰 바탕은 한가운데에 부품이 올라가 있어서, 앞쪽 귀퉁이 가까이에 점을 찍어요.
    // 보드는 왼쪽, 브레드보드는 오른쪽 귀퉁이라서 두 점이 서로 멀리 떨어져요.
    const anchor =
      info.id === 'board'
        ? new THREE.Vector3(box.min.x + size.x * 0.1, box.max.y, box.max.z - size.z * 0.1)
        : info.id === 'breadboard'
          ? new THREE.Vector3(box.max.x - size.x * 0.08, box.max.y, box.max.z - size.z * 0.12)
          : new THREE.Vector3(centre.x, (solid.isEmpty() ? box : solid).max.y, centre.z);
    return [{ info, object, box, anchor }];
  });
}

/** 3D 화면 위에 얹은 층의 너비를 따라가요. */
function useWidth(host: HTMLElement): number {
  return useSyncExternalStore(
    useCallback(
      (notify: () => void) => {
        const observer = new ResizeObserver(notify);
        observer.observe(host);
        return () => observer.disconnect();
      },
      [host],
    ),
    () => host.clientWidth,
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
  const compact = useWidth(host) < COMPACT;

  /** 배선 카드가 되도록 덮지 않을 부품의 자리: 보드와 브레드보드 말고 부품마다 윗면의 아홉 점과 한가운데 */
  const partPoints = useMemo(
    () =>
      shapes
        .filter(({ info }) => !BACKDROPS.has(info.id))
        .flatMap(({ box }) => {
          const points = [box.getCenter(new THREE.Vector3())];
          for (const u of [0, 0.5, 1]) {
            for (const v of [0, 0.5, 1]) {
              points.push(new THREE.Vector3(THREE.MathUtils.lerp(box.min.x, box.max.x, u), box.max.y, THREE.MathUtils.lerp(box.min.z, box.max.z, v)));
            }
          }
          return points;
        }),
    [shapes],
  );

  // ── 부품 카드
  const partItems = useMemo<Callout[]>(
    () =>
      shapes.map(({ info, box, anchor, keepOff }) => ({
        id: info.id,
        anchor,
        box,
        backdrop: BACKDROPS.has(info.id),
        keepOff,
        title: info.name,
        text: info.about,
        icon: info.icon,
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
  const [pickedWire, setPickedWire] = useState<string | null>(null);
  const [hoveredWire, setHoveredWire] = useState<string | null>(null);
  const [pointed, setPointed] = useState<WireInfo | null>(null);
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
  const framed = shown?.box ?? (wireMode ? undefined : shapes.find((shape) => shape.info.id === hoveredPart)?.box);
  useEffect(() => {
    stage.markPart(framed ?? null);
    return () => stage.markPart(null);
  }, [stage, framed]);

  // 3D 화면 위에 떠 있는 것(도구 막대, 패널 단추, 조작 카드)이 가린 만큼 장면이 비켜나요.
  // 그래서 고른 부품도, 나머지도 가려지지 않고 계속 보여요.
  const shownId = shown?.info.id;
  const settled = useRef(false);
  useEffect(() => {
    const root = host.parentElement;
    const toolbar = root?.querySelector<HTMLElement>('.stage-toolbar');
    const toggle = root?.querySelector<HTMLElement>('.panel-toggle');
    const apply = () => {
      const el = shownId ? card.current : null;
      const inset: Inset = {
        bottom: toolbar ? host.clientHeight - toolbar.offsetTop + 4 : 0,
        // 패널 단추는 넓은 화면에서 오른쪽 가장자리에 세로로 서 있어요. 좁은 화면에서는 도구 막대 아래에 있어요.
        right: toggle && toggle.offsetHeight > toggle.offsetWidth ? host.clientWidth - toggle.offsetLeft + 4 : 0,
      };
      if (el && compact) inset.top = el.offsetTop + el.offsetHeight + 6;
      else if (el) inset.left = el.offsetLeft + el.offsetWidth + 6;
      // 처음 한 번은 바로 맞추고, 그 뒤에 카드가 뜨고 닫힐 때는 부드럽게 옮겨요.
      stage.setInset(inset, !settled.current);
      settled.current = true;
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(host);
    if (toolbar) observer.observe(toolbar);
    if (shownId && card.current) observer.observe(card.current);
    return () => observer.disconnect();
  }, [stage, host, shownId, compact]);
  useEffect(() => () => stage.setInset({}, true), [stage]);

  // 좁은 화면에서는 조작 카드가 위쪽 절반을 덮어요. 남은 자리에 고른 부품을 크게 보여 주고, 닫으면 보던 시점으로 돌아가요.
  const shownBox = shown?.box;
  useEffect(() => {
    if (!compact || !shownBox) return;
    const back = stage.remember();
    // 카드의 높이가 정해진 뒤(가려진 자리를 알린 뒤)에 다가가요.
    const id = requestAnimationFrame(() => stage.focus(shownBox));
    return () => {
      cancelAnimationFrame(id);
      back();
    };
    // 부품이 바뀔 때만 다시 맞춰요. 상자는 값이 바뀔 때마다 새로 만들어져요.
  }, [stage, compact, shownId]);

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
        const back = opener.current;
        const target =
          back instanceof HTMLElement && back.isConnected && back !== document.body
            ? back
            : (host.querySelector<HTMLElement>(`.callout[data-id="${CSS.escape(shownId)}"]`) ??
              host.querySelector<HTMLElement>(`.hotspot[data-id="${CSS.escape(shownId)}"]`));
        target?.focus({ preventScroll: true });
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
          <div className="wire-intro" id="wire-intro" aria-live="polite">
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
                <p>{wiring!.intro}</p>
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
            small={compact}
            selected={pickedWire}
            action="선 설명 보기"
            onSelect={toggleWire}
            onHover={setHoveredWire}
            blocked={blocked}
            avoid={partPoints}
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
          small={compact}
          selected={shown?.info.id ?? null}
          action="자세히 보기"
          onSelect={selectPart}
          onHover={setHoveredPart}
          tether={card}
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
          focusKey={inspecting?.focus}
          nonce={inspecting?.nonce}
          running={running}
          onChange={onChange}
          onReset={() => onReset(params.map((param) => param.key))}
          onZoom={() => stage.focus(shown.box)}
          onToggleRun={onToggleRun}
          onClose={close}
          onPointWire={setPointed}
        />
      ) : null}
    </>
  );
}

/** 카드가 비켜야 할 자리로만 넣은 상자의 안에 있는지 */
function isInRoom(object: THREE.Object3D): boolean {
  for (let o = object.parent; o; o = o.parent) if (o.userData.room) return true;
  return false;
}
