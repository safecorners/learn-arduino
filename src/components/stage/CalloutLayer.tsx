'use client';

import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type RefObject } from 'react';
import * as THREE from 'three';
import type { IconName } from '@/lessons/types';
import { beforeDot, dotUnder, enterHull, growHull, hullOf, nearestOnRect, showCallouts, type CalloutItem, type Point, type Rect } from '@/lib/callouts';
import type { Stage } from '@/scene/stage';
import { Icon } from './Icon';

export interface Callout {
  id: string;
  anchor: THREE.Vector3;
  box?: THREE.Box3;
  backdrop?: boolean;
  keepOff?: THREE.Box3;
  yields?: boolean;
  title: string;
  text: string;
  icon?: IconName;
  noDot?: boolean;
  wire?: { color: string; pinLabel: string; object?: THREE.Object3D };
  occluder?: THREE.Object3D;
}

interface CalloutLayerProps {
  stage: Stage;
  overlayHost: HTMLElement;
  items: readonly Callout[];
  showCards: boolean;
  briefCards?: boolean;
  selected: string | null;
  actionLabel: string;
  onSelect(id: string): void;
  onHover?(id: string | null): void;
  tetherFrom?: RefObject<HTMLElement | null>;
  noteTarget?: { at: THREE.Vector3; outlineBox?: THREE.Box3 };
  blocked(): Rect[];
  wireAnchorsToAvoid?: readonly THREE.Vector3[];
  partBoxesToAvoid?: readonly THREE.Box3[];
}

interface Nodes {
  dot: HTMLButtonElement | null;
  card: HTMLButtonElement | null;
  line: SVGLineElement | null;
}

interface CardOffset {
  x: number;
  y: number;
  toX: number;
  toY: number;
}

const CORNERS = [0, 1, 2, 3, 4, 5, 6, 7];
const OWN_SURFACE_TOLERANCE_MM = 1.5;

function isDrawn(object: THREE.Object3D): boolean {
  if (!(object as THREE.Mesh).isMesh) return false;
  for (let at: THREE.Object3D | null = object; at; at = at.parent) if (!at.visible) return false;
  return true;
}
const OUTLINE_GAP_PX = 4;
const SETTLE_MS = 140;

export function CalloutLayer({
  stage,
  overlayHost,
  items,
  showCards,
  briefCards = false,
  selected,
  actionLabel,
  onSelect,
  onHover,
  tetherFrom,
  noteTarget,
  blocked,
  wireAnchorsToAvoid,
  partBoxesToAvoid,
}: CalloutLayerProps) {
  const nodes = useRef(new Map<string, Nodes>());
  const tetherLine = useRef<SVGLineElement>(null);
  const outlineShape = useRef<SVGPolygonElement>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const hover = (id: string | null) => {
    setHoveredId(id);
    onHover?.(id);
  };
  const hoverOnlyIfPointerMoved = (id: string) => () => hover(id);
  const forgetHoverOfRemovedCards = useEffectEvent(() => hover(null));
  useEffect(() => {
    if (showCards) return () => forgetHoverOfRemovedCards();
  }, [showCards]);
  const live = useRef({ showCards, selected, blocked, noteTarget });
  useEffect(() => {
    live.current = { showCards, selected, blocked, noteTarget };
  });
  const placementStale = useRef(true);

  const node = (id: string): Nodes => {
    let found = nodes.current.get(id);
    if (!found) nodes.current.set(id, (found = { dot: null, card: null, line: null }));
    return found;
  };

  useEffect(() => {
    const cardOffsets = new Map<string, CardOffset>();
    const seen = new Map<string, { x: number; y: number }>();
    const corner = new THREE.Vector3();
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector3();
    const toAnchor = new THREE.Vector3();
    const hiddenDots = new Set<string>();
    const crowdedOutCards = new Set<string>();
    const findHiddenDots = () => {
      hiddenDots.clear();
      const { width, height } = stage.size;
      for (const item of items) {
        const at = stage.toScreen(item.anchor);
        if (at.x < 0 || at.y < 0 || at.x > width || at.y > height) {
          hiddenDots.add(item.id);
          continue;
        }
        if (!item.occluder) continue;
        ndc.copy(item.anchor).project(stage.camera);
        ray.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), stage.camera);
        const depth = toAnchor.copy(item.anchor).sub(ray.ray.origin).dot(ray.ray.direction);
        const first = ray.intersectObject(item.occluder, true).find((hit) => isDrawn(hit.object));
        if (first && first.distance < depth - OWN_SURFACE_TOLERANCE_MM) hiddenDots.add(item.id);
      }
    };
    stage.pointer.spotAt = (x, y) =>
      dotUnder(
        items.flatMap(({ id, wire }) => {
          const at = seen.get(id);
          return at && !hiddenDots.has(id) && (!wire || wire.object?.visible) ? [{ id, ...at }] : [];
        }),
        x,
        y,
      );
    let movedAt = performance.now();
    let settled = false;
    placementStale.current = true;

    const screenHullOf = (box: THREE.Box3): Point[] =>
      hullOf(
        CORNERS.map((i) => {
          corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
          return stage.toScreen(corner);
        }),
      );

    const forgetRestSpots = () => {
      for (const { card } of nodes.current.values()) {
        if (!card) continue;
        delete card.dataset.restX;
        delete card.dataset.restY;
      }
    };

    const arrange = () => {
      const { width, height } = stage.size;
      const boxes: CalloutItem[] = [];
      for (const item of items) {
        const card = nodes.current.get(item.id)?.card;
        const at = seen.get(item.id);
        if (!card || !at || hiddenDots.has(item.id)) continue;
        boxes.push({
          id: item.id,
          x: at.x,
          y: at.y,
          width: card.offsetWidth,
          height: card.offsetHeight,
          body: item.box ? screenHullOf(item.box) : undefined,
          backdrop: item.backdrop,
          keepOff: item.keepOff ? screenHullOf(item.keepOff) : undefined,
          yields: item.yields,
        });
      }
      const wireSpotsToAvoid = (wireAnchorsToAvoid ?? []).map((point) => {
        const p = stage.toScreen(point);
        return { x: p.x - 16, y: p.y - 16, width: 32, height: 32 };
      });
      const partShapesToAvoid = (partBoxesToAvoid ?? []).map(screenHullOf);
      crowdedOutCards.clear();
      for (const { id } of boxes) crowdedOutCards.add(id);
      forgetRestSpots();
      for (const spot of showCallouts(boxes, { width, height, margin: 10, blocked: live.current.blocked(), wireSpotsToAvoid, partShapesToAvoid })) {
        crowdedOutCards.delete(spot.id);
        const card = nodes.current.get(spot.id)?.card;
        if (card) {
          card.dataset.restX = spot.x.toFixed(1);
          card.dataset.restY = spot.y.toFixed(1);
        }
        const at = seen.get(spot.id)!;
        const toX = spot.x - at.x;
        const toY = spot.y - at.y;
        const current = cardOffsets.get(spot.id);
        cardOffsets.set(spot.id, current ? { ...current, toX, toY } : { x: toX, y: toY, toX, toY });
      }
      overlayHost.dataset.cardsPlaced = String(Number(overlayHost.dataset.cardsPlaced ?? 0) + 1);
    };

    const stop = stage.onFrame(() => {
      const now = performance.now();
      let moved = false;
      for (const item of items) {
        const p = stage.toScreen(item.anchor);
        const before = seen.get(item.id);
        if (!before || Math.abs(before.x - p.x) > 0.5 || Math.abs(before.y - p.y) > 0.5) moved = true;
        seen.set(item.id, p);
      }
      if (moved) {
        if (settled) forgetRestSpots();
        movedAt = now;
        settled = false;
      } else if ((!settled && now - movedAt > SETTLE_MS) || placementStale.current) {
        settled = true;
        placementStale.current = false;
        findHiddenDots();
        if (live.current.showCards) arrange();
      }

      const { selected: picked, showCards: cardsShown } = live.current;
      for (const item of items) {
        const at = seen.get(item.id)!;
        const { dot, card, line } = nodes.current.get(item.id) ?? {};
        const dotHidden = hiddenDots.has(item.id) && item.id !== picked;
        dot?.classList.toggle('is-occluded', dotHidden);
        for (const el of [card, line]) el?.classList.toggle('is-occluded', dotHidden || (crowdedOutCards.has(item.id) && item.id !== picked));
        if (dot) dot.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
        const offset = cardOffsets.get(item.id);
        if (!card || !line || !offset || !cardsShown) continue;
        offset.x += (offset.toX - offset.x) * 0.3;
        offset.y += (offset.toY - offset.y) * 0.3;
        const x = at.x + offset.x;
        const y = at.y + offset.y;
        card.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        card.classList.add('is-placed');
        const from = nearestOnRect({ x, y, width: card.offsetWidth, height: card.offsetHeight }, at.x, at.y);
        const to = item.noDot ? beforeDot(from, at) : at;
        line.setAttribute('x1', from.x.toFixed(1));
        line.setAttribute('y1', from.y.toFixed(1));
        line.setAttribute('x2', to.x.toFixed(1));
        line.setAttribute('y2', to.y.toFixed(1));
        line.classList.add('is-placed');
      }

      const { noteTarget: note } = live.current;
      const outline = note?.outlineBox ? growHull(screenHullOf(note.outlineBox), OUTLINE_GAP_PX) : [];
      const shape = outlineShape.current;
      if (shape) {
        shape.style.display = outline.length ? '' : 'none';
        if (outline.length) shape.setAttribute('points', outline.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
      }

      const tether = tetherLine.current;
      if (tether) {
        const panel = tetherFrom?.current;
        const target = note ? stage.toScreen(note.at) : picked ? seen.get(picked) : undefined;
        if (panel && target) {
          const from = nearestOnRect(
            { x: panel.offsetLeft, y: panel.offsetTop, width: panel.offsetWidth, height: panel.offsetHeight },
            target.x,
            target.y,
          );
          const noDot = note || items.find((item) => item.id === picked)?.noDot;
          const to = outline.length ? enterHull(from, target, outline) : noDot ? beforeDot(from, target) : target;
          tether.setAttribute('x1', from.x.toFixed(1));
          tether.setAttribute('y1', from.y.toFixed(1));
          tether.setAttribute('x2', to.x.toFixed(1));
          tether.setAttribute('y2', to.y.toFixed(1));
          tether.style.display = Math.hypot(from.x - target.x, from.y - target.y) > 12 ? '' : 'none';
        } else {
          tether.style.display = 'none';
        }
      }
    });
    return () => {
      stage.pointer.spotAt = null;
      stop();
    };
  }, [stage, overlayHost, items, tetherFrom, wireAnchorsToAvoid, partBoxesToAvoid]);

  useEffect(() => {
    placementStale.current = true;
  }, [showCards, selected, briefCards]);
  useEffect(() => {
    const main = overlayHost.parentElement;
    const observer = new ResizeObserver(() => {
      placementStale.current = true;
    });
    observer.observe(overlayHost);
    const readout = main?.querySelector('.pin-readout');
    if (readout) observer.observe(readout);
    return () => observer.disconnect();
  }, [overlayHost]);

  return (
    <div className="callouts" data-labels={showCards ? 'on' : 'off'} data-size={briefCards ? 'small' : undefined}>
      <svg className="leaders" aria-hidden="true">
        {items.map((item) => (
          <line
            key={item.id}
            data-hot={item.id === hoveredId || undefined}
            ref={(el) => {
              node(item.id).line = el;
            }}
          />
        ))}
        <line className="tether" ref={tetherLine} style={{ display: 'none' }} />
        <polygon className="outline" ref={outlineShape} style={{ display: 'none' }} />
      </svg>
      {items.map((item, index) => (
        <button
          key={`dot:${item.id}`}
          type="button"
          className={item.id === selected ? 'hotspot is-on' : 'hotspot'}
          data-id={item.id}
          data-kind={item.wire ? 'wire' : 'part'}
          data-bare={item.noDot || undefined}
          data-hot={item.id === hoveredId || undefined}
          tabIndex={showCards ? -1 : 0}
          aria-hidden={showCards || undefined}
          aria-label={`${item.title} ${actionLabel}`}
          title={showCards ? undefined : item.title}
          style={{ '--i': index, ...(item.wire ? { '--dot': item.wire.color } : {}) } as CSSProperties}
          ref={(el) => {
            node(item.id).dot = el;
          }}
          onClick={() => onSelect(item.id)}
          onPointerMove={hoverOnlyIfPointerMoved(item.id)}
          onPointerLeave={() => hover(null)}
          onFocus={() => hover(item.id)}
          onBlur={() => hover(null)}
        />
      ))}
      {showCards
        ? items.map((item) => (
            <button
              key={`card:${item.id}`}
              type="button"
              className={item.wire ? 'callout is-wire' : 'callout'}
              data-id={item.id}
              data-hot={item.id === hoveredId || undefined}
              aria-pressed={item.wire ? item.id === selected : undefined}
              aria-label={item.wire ? `${item.wire.pinLabel}, ${item.title}. ${item.text}` : item.text ? `${item.title} ${actionLabel}. ${item.text}` : `${item.title} ${actionLabel}`}
              style={item.wire ? ({ '--wire': item.wire.color } as CSSProperties) : undefined}
              ref={(el) => {
                node(item.id).card = el;
              }}
              onClick={() => onSelect(item.id)}
              onPointerMove={hoverOnlyIfPointerMoved(item.id)}
              onPointerLeave={() => hover(null)}
              onFocus={() => hover(item.id)}
              onBlur={() => hover(null)}
            >
              <span className="callout-head">
                {item.icon ? <Icon name={item.icon} size={16} /> : null}
                {item.wire ? (
                  <>
                    <span className="wire-pin">{item.wire.pinLabel}</span>
                    <span className="wire-line" aria-hidden="true" />
                  </>
                ) : null}
                <span className="callout-title">{item.title}</span>
              </span>
              {item.wire || !item.text ? null : <span className="callout-text">{item.text}</span>}
            </button>
          ))
        : null}
    </div>
  );
}
