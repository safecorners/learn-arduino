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
  wire?: { color: string; pin: string; object?: THREE.Object3D };
  occluder?: THREE.Object3D;
}

interface CalloutLayerProps {
  stage: Stage;
  host: HTMLElement;
  items: readonly Callout[];
  labels: boolean;
  small?: boolean;
  selected: string | null;
  action: string;
  onSelect(id: string): void;
  onHover?(id: string | null): void;
  tether?: RefObject<HTMLElement | null>;
  pinned?: { at: THREE.Vector3; outline?: THREE.Box3 };
  blocked(): Rect[];
  avoid?: readonly THREE.Vector3[];
  shun?: readonly THREE.Box3[];
}

interface Nodes {
  dot: HTMLButtonElement | null;
  card: HTMLButtonElement | null;
  line: SVGLineElement | null;
}

interface Offset {
  x: number;
  y: number;
  toX: number;
  toY: number;
}

const CORNERS = [0, 1, 2, 3, 4, 5, 6, 7];
const OCCLUDE_MM = 1.5;

function isDrawn(object: THREE.Object3D): boolean {
  if (!(object as THREE.Mesh).isMesh) return false;
  for (let at: THREE.Object3D | null = object; at; at = at.parent) if (!at.visible) return false;
  return true;
}
const OUTLINE_PX = 4;
const SETTLE_MS = 140;

export function CalloutLayer({
  stage,
  host,
  items,
  labels,
  small = false,
  selected,
  action,
  onSelect,
  onHover,
  tether,
  pinned,
  blocked,
  avoid,
  shun,
}: CalloutLayerProps) {
  const nodes = useRef(new Map<string, Nodes>());
  const tetherLine = useRef<SVGLineElement>(null);
  const outlineShape = useRef<SVGPolygonElement>(null);
  const [hot, setHot] = useState<string | null>(null);
  const hover = (id: string | null) => {
    setHot(id);
    onHover?.(id);
  };
  const forgetHover = useEffectEvent(() => hover(null));
  useEffect(() => {
    if (labels) return () => forgetHover();
  }, [labels]);
  const live = useRef({ labels, selected, blocked, pinned });
  useEffect(() => {
    live.current = { labels, selected, blocked, pinned };
  });
  const stale = useRef(true);

  const node = (id: string): Nodes => {
    let found = nodes.current.get(id);
    if (!found) nodes.current.set(id, (found = { dot: null, card: null, line: null }));
    return found;
  };

  useEffect(() => {
    const offsets = new Map<string, Offset>();
    const seen = new Map<string, { x: number; y: number }>();
    const corner = new THREE.Vector3();
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector3();
    const toAnchor = new THREE.Vector3();
    const hidden = new Set<string>();
    const crowded = new Set<string>();
    const findHidden = () => {
      hidden.clear();
      const { width, height } = stage.size;
      for (const item of items) {
        const at = stage.toScreen(item.anchor);
        if (at.x < 0 || at.y < 0 || at.x > width || at.y > height) {
          hidden.add(item.id);
          continue;
        }
        if (!item.occluder) continue;
        ndc.copy(item.anchor).project(stage.camera);
        ray.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), stage.camera);
        const depth = toAnchor.copy(item.anchor).sub(ray.ray.origin).dot(ray.ray.direction);
        const first = ray.intersectObject(item.occluder, true).find((hit) => isDrawn(hit.object));
        if (first && first.distance < depth - OCCLUDE_MM) hidden.add(item.id);
      }
    };
    stage.pointer.spotAt = (x, y) =>
      dotUnder(
        items.flatMap(({ id, wire }) => {
          const at = seen.get(id);
          return at && !hidden.has(id) && (!wire || wire.object?.visible) ? [{ id, ...at }] : [];
        }),
        x,
        y,
      );
    let movedAt = performance.now();
    let settled = false;
    stale.current = true;

    const shapeOf = (box: THREE.Box3): Point[] =>
      hullOf(
        CORNERS.map((i) => {
          corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
          return stage.toScreen(corner);
        }),
      );

    const forgetRest = () => {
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
        if (!card || !at || hidden.has(item.id)) continue;
        boxes.push({
          id: item.id,
          x: at.x,
          y: at.y,
          width: card.offsetWidth,
          height: card.offsetHeight,
          body: item.box ? shapeOf(item.box) : undefined,
          backdrop: item.backdrop,
          keepOff: item.keepOff ? shapeOf(item.keepOff) : undefined,
          yields: item.yields,
        });
      }
      const keepClear = (avoid ?? []).map((point) => {
        const p = stage.toScreen(point);
        return { x: p.x - 16, y: p.y - 16, width: 32, height: 32 };
      });
      const parts = (shun ?? []).map(shapeOf);
      crowded.clear();
      for (const { id } of boxes) crowded.add(id);
      forgetRest();
      for (const spot of showCallouts(boxes, { width, height, margin: 10, blocked: live.current.blocked(), avoid: keepClear, shun: parts })) {
        crowded.delete(spot.id);
        const card = nodes.current.get(spot.id)?.card;
        if (card) {
          card.dataset.restX = spot.x.toFixed(1);
          card.dataset.restY = spot.y.toFixed(1);
        }
        const at = seen.get(spot.id)!;
        const toX = spot.x - at.x;
        const toY = spot.y - at.y;
        const now = offsets.get(spot.id);
        offsets.set(spot.id, now ? { ...now, toX, toY } : { x: toX, y: toY, toX, toY });
      }
      host.dataset.cardsPlaced = String(Number(host.dataset.cardsPlaced ?? 0) + 1);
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
        if (settled) forgetRest();
        movedAt = now;
        settled = false;
      } else if ((!settled && now - movedAt > SETTLE_MS) || stale.current) {
        settled = true;
        stale.current = false;
        findHidden();
        if (live.current.labels) arrange();
      }

      const { selected: picked, labels: shown } = live.current;
      for (const item of items) {
        const at = seen.get(item.id)!;
        const { dot, card, line } = nodes.current.get(item.id) ?? {};
        const away = hidden.has(item.id) && item.id !== picked;
        dot?.classList.toggle('is-occluded', away);
        for (const el of [card, line]) el?.classList.toggle('is-occluded', away || (crowded.has(item.id) && item.id !== picked));
        if (dot) dot.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
        const offset = offsets.get(item.id);
        if (!card || !line || !offset || !shown) continue;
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

      const { pinned: pin } = live.current;
      const around = pin?.outline ? growHull(shapeOf(pin.outline), OUTLINE_PX) : [];
      const shape = outlineShape.current;
      if (shape) {
        shape.style.display = around.length ? '' : 'none';
        if (around.length) shape.setAttribute('points', around.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
      }

      const rope = tetherLine.current;
      if (rope) {
        const panel = tether?.current;
        const target = pin ? stage.toScreen(pin.at) : picked ? seen.get(picked) : undefined;
        if (panel && target) {
          const from = nearestOnRect(
            { x: panel.offsetLeft, y: panel.offsetTop, width: panel.offsetWidth, height: panel.offsetHeight },
            target.x,
            target.y,
          );
          const bare = pin || items.find((item) => item.id === picked)?.noDot;
          const to = around.length ? enterHull(from, target, around) : bare ? beforeDot(from, target) : target;
          rope.setAttribute('x1', from.x.toFixed(1));
          rope.setAttribute('y1', from.y.toFixed(1));
          rope.setAttribute('x2', to.x.toFixed(1));
          rope.setAttribute('y2', to.y.toFixed(1));
          rope.style.display = Math.hypot(from.x - target.x, from.y - target.y) > 12 ? '' : 'none';
        } else {
          rope.style.display = 'none';
        }
      }
    });
    return () => {
      stage.pointer.spotAt = null;
      stop();
    };
  }, [stage, host, items, tether, avoid, shun]);

  useEffect(() => {
    stale.current = true;
  }, [labels, selected, small]);
  useEffect(() => {
    const main = host.parentElement;
    const observer = new ResizeObserver(() => {
      stale.current = true;
    });
    observer.observe(host);
    const readout = main?.querySelector('.pin-readout');
    if (readout) observer.observe(readout);
    return () => observer.disconnect();
  }, [host]);

  return (
    <div className="callouts" data-labels={labels ? 'on' : 'off'} data-size={small ? 'small' : undefined}>
      <svg className="leaders" aria-hidden="true">
        {items.map((item) => (
          <line
            key={item.id}
            data-hot={item.id === hot || undefined}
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
          data-hot={item.id === hot || undefined}
          tabIndex={labels ? -1 : 0}
          aria-hidden={labels || undefined}
          aria-label={`${item.title} ${action}`}
          title={labels ? undefined : item.title}
          style={{ '--i': index, ...(item.wire ? { '--dot': item.wire.color } : {}) } as CSSProperties}
          ref={(el) => {
            node(item.id).dot = el;
          }}
          onClick={() => onSelect(item.id)}
          onPointerMove={() => hover(item.id)}
          onPointerLeave={() => hover(null)}
          onFocus={() => hover(item.id)}
          onBlur={() => hover(null)}
        />
      ))}
      {labels
        ? items.map((item) => (
            <button
              key={`card:${item.id}`}
              type="button"
              className={item.wire ? 'callout is-wire' : 'callout'}
              data-id={item.id}
              data-hot={item.id === hot || undefined}
              aria-pressed={item.wire ? item.id === selected : undefined}
              aria-label={item.wire ? `${item.wire.pin}, ${item.title}. ${item.text}` : item.text ? `${item.title} ${action}. ${item.text}` : `${item.title} ${action}`}
              style={item.wire ? ({ '--wire': item.wire.color } as CSSProperties) : undefined}
              ref={(el) => {
                node(item.id).card = el;
              }}
              onClick={() => onSelect(item.id)}
              onPointerMove={() => hover(item.id)}
              onPointerLeave={() => hover(null)}
              onFocus={() => hover(item.id)}
              onBlur={() => hover(null)}
            >
              <span className="callout-head">
                {item.icon ? <Icon name={item.icon} size={16} /> : null}
                {item.wire ? (
                  <>
                    <span className="wire-pin">{item.wire.pin}</span>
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
