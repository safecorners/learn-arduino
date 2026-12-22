'use client';

import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type RefObject } from 'react';
import * as THREE from 'three';
import type { IconName } from '@/lessons/types';
import { beforeDot, dotUnder, enterHull, growHull, hullOf, nearestOnRect, showCallouts, type CalloutItem, type Point, type Rect } from '@/lib/callouts';
import type { Stage } from '@/scene/stage';
import { Icon } from './Icon';

/** 3D 화면의 한 점에 붙는 이름표 */
export interface Callout {
  id: string;
  /** 점을 찍을 자리 (세계 좌표) */
  anchor: THREE.Vector3;
  /** 가리키는 것의 상자. 이름표가 그 위를 덮지 않게 해요. */
  box?: THREE.Box3;
  /** 이름표가 올라와도 되는 큰 바탕(보드, 브레드보드) */
  backdrop?: boolean;
  /** 되도록 비워 둘 상자 (보드 위의 한 부분이라면 보드 전체) */
  keepOff?: THREE.Box3;
  /** 자리가 모자라면 다른 이름표에 양보하고 점만 남아요. */
  yields?: boolean;
  title: string;
  /** 이름 밑에 적는 한 줄 설명. 비어 있으면 이름만 적어요 (설명이 구역마다 따로인 부분). */
  text: string;
  /** 부품의 그림. 있으면 설명을 늘 보여 주는 부품 카드예요. */
  icon?: IconName;
  /** 점을 그리지 않아요(점에 다 덮이는 작은 부품). 누르는 자리와 초점은 그대로 두고, 선은 그 앞에서 멈춰요. */
  noDot?: boolean;
  /**
   * 전선의 색과 보드 핀의 이름표. 있으면 "핀 ━ 닿는 곳"만 적는 배선 카드예요 (설명은 배선 안내 자리에 나와요).
   * object는 3D 전선이에요. 빼 둔 선은 숨겨져 있어서, 그 점을 눌러도 고르지 않아요.
   */
  wire?: { color: string; pin: string; object?: THREE.Object3D };
  /**
   * 점을 가릴 수 있는 것 (보드 위의 한 부분이면 보드). 시점을 돌려 점이 이것의 다른 부분 뒤로 숨으면
   * 점과 카드를 감춰요. 가려진 부분을 엉뚱한 자리에서 가리키지 않게요.
   */
  occluder?: THREE.Object3D;
}

interface CalloutLayerProps {
  stage: Stage;
  /** 3D 화면 위에 얹은 층. 크기가 바뀌면 자리를 다시 잡아요. */
  host: HTMLElement;
  items: readonly Callout[];
  /** 카드를 보여 줄지. false면 점만 남아요. */
  labels: boolean;
  /** 좁은 화면: 카드에 이름(배선 카드는 핀)만 적어요. */
  small?: boolean;
  /** 고른 것의 id */
  selected: string | null;
  /** 누르면 무엇을 하는지 (읽기 도구용, 예: "자세히 보기") */
  action: string;
  onSelect(id: string): void;
  onHover?(id: string | null): void;
  /** 고른 점까지 점선을 그을 조작 카드. 없으면 긋지 않아요. */
  tether?: RefObject<HTMLElement | null>;
  /**
   * 고른 것이 items에 없을 때(설명 카드를 연 것) 점선이 닿을 자리 (세계 좌표).
   * outline: 그 부품의 상자예요. 화면에 비친 윤곽을 따라 둘레를 그려요. 작은 부품은 이웃과 1mm도 떨어져 있지 않아서
   * 기판에 그리는 테두리로는 이웃까지 둘러싸거나 이웃에 가려져요. 큰 부품 뒤에 숨은 것도 둘레는 보여요.
   */
  pinned?: { at: THREE.Vector3; outline?: THREE.Box3 };
  /** 카드를 놓지 않을 자리를 돌려줘요 (3D 화면 안의 좌표). */
  blocked(): Rect[];
  /** 카드가 되도록 덮지 않을 점 (세계 좌표). 점퍼선이 지나는 곳이에요. */
  avoid?: readonly THREE.Vector3[];
  /** 카드가 덮지 않을 부품의 자리 (세계 좌표). 배선 카드가 부품을 가리지 않게 해요. */
  shun?: readonly THREE.Box3[];
}

interface Nodes {
  dot: HTMLButtonElement | null;
  card: HTMLButtonElement | null;
  line: SVGLineElement | null;
}

/** 카드가 점에서 떨어져 있는 거리. 시점이 움직이는 동안에는 이 거리를 지킨 채 점을 따라가요. */
interface Offset {
  x: number;
  y: number;
  /** 옮겨 갈 자리 */
  toX: number;
  toY: number;
}

const CORNERS = [0, 1, 2, 3, 4, 5, 6, 7];
/** 점보다 이만큼(mm) 더 앞에서 무언가에 닿아야 가려졌다고 봐요. 점이 찍힌 면 자체는 가림이 아니에요. */
const OCCLUDE_MM = 1.5;

/** 보이는 메시인지 (보이지 않는 자리 상자나 숨긴 부분은 가리지 않아요) */
function isDrawn(object: THREE.Object3D): boolean {
  if (!(object as THREE.Mesh).isMesh) return false;
  for (let at: THREE.Object3D | null = object; at; at = at.parent) if (!at.visible) return false;
  return true;
}
/** 부품의 윤곽과 그 둘레에 그리는 선 사이의 틈 (px) */
const OUTLINE_PX = 4;
/** 시점이 이만큼(ms) 가만히 있으면 카드의 자리를 다시 잡아요. */
const SETTLE_MS = 140;

/**
 * 3D 화면 위의 점, 카드, 점선이에요. 점은 부품(또는 전선)의 자리에 찍히고, 카드는 그 가까이에 놓여요.
 * 화면을 그릴 때마다 자리를 DOM에 바로 써요. React는 무엇이 있는지만 그려요.
 */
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
  // 마우스를 올리거나 초점을 준 이름표예요. 그 선과 점, 카드를 함께 강조해요.
  const [hot, setHot] = useState<string | null>(null);
  const hover = (id: string | null) => {
    setHot(id);
    onHover?.(id);
  };
  // 조작 카드가 열리면 이름표가 사라져요(부품은 이름표만, 배선은 이 층이 통째로). 사라진 이름표는 벗어났다는 것(leave, blur)을
  // 알리지 않아서 여기서 지워요. 지우지 않으면 카드를 닫은 뒤에도 앞서 올려 둔 부품이나 핀이 고른 것처럼 강조돼 있어요.
  const forgetHover = useEffectEvent(() => hover(null));
  useEffect(() => {
    if (labels) return () => forgetHover();
  }, [labels]);
  const live = useRef({ labels, selected, blocked, pinned });
  useEffect(() => {
    live.current = { labels, selected, blocked, pinned };
  });
  /** 카드의 자리를 다시 잡아 달라는 표시 (카드나 주변의 크기가 바뀌었을 때) */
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
    /** 시점에 가려졌거나 3D 화면 밖으로 나간 점의 id */
    const hidden = new Set<string>();
    /** 놓을 빈 자리가 없어서 감춘 카드(showCallouts가 골라요). 선도 함께 감추고 점만 남겨요. */
    const crowded = new Set<string>();
    /** 시점이 멈췄을 때 가려진 점을 다시 찾아요. 3D 화면 밖으로 나간 점도 감춰요(크게 확대했을 때). */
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
    // 카드가 보일 때 점은 누르기를 받지 않아요(점 위에서 끌어도 시점이 돌아요). 대신 3D 화면이 누른 자리의 점을 여기에 물어요.
    // 전선의 점이면 그 선이에요. 가려져서 감춘 점과 빼 둔 선의 점은 빼요.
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

    /** 상자가 화면에서 차지하는 자리. 비스듬히 보이는 상자라 여섯 모서리의 다각형이에요. */
    const shapeOf = (box: THREE.Box3): Point[] =>
      hullOf(
        CORNERS.map((i) => {
          corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
          return stage.toScreen(corner);
        }),
      );

    /** 카드가 닿을 자리를 지워요. 시점이 움직이기 시작하면 그 자리는 더 맞지 않아요. */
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
        // 카드가 미끄러져 가 닿을 자리예요. 신호 꼬리표(SignalLayer)가 카드가 닿기 전에 그 자리를 비켜요.
        const card = nodes.current.get(spot.id)?.card;
        if (card) {
          card.dataset.restX = spot.x.toFixed(1);
          card.dataset.restY = spot.y.toFixed(1);
        }
        const at = seen.get(spot.id)!;
        const toX = spot.x - at.x;
        const toY = spot.y - at.y;
        const now = offsets.get(spot.id);
        // 처음 놓을 때는 바로, 그 뒤로는 미끄러지듯 옮겨요.
        offsets.set(spot.id, now ? { ...now, toX, toY } : { x: toX, y: toY, toX, toY });
      }
      // 카드의 자리를 새로 잡았다고 알려요. 신호 꼬리표가 다음 그림에서 자리를 다시 골라요.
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
        // 가려진 점은 점, 카드, 선을 모두 감춰요. 시점을 돌려 다시 보이면 돌아와요.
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

      // 설명 카드를 연 부품의 둘레
      const { pinned: pin } = live.current;
      const around = pin?.outline ? growHull(shapeOf(pin.outline), OUTLINE_PX) : [];
      const shape = outlineShape.current;
      if (shape) {
        shape.style.display = around.length ? '' : 'none';
        if (around.length) shape.setAttribute('points', around.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
      }

      // 조작 카드에서 고른 점까지 잇는 점선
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
          // 점이 없으면 부품을 덮지 않게 그 앞에서 멈춰요. 둘레가 있으면 둘레까지만 그어요.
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

  // 카드를 켜거나 끄거나, 3D 화면이나 핀 표시의 크기가 바뀌면 자리를 다시 잡아요.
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
          // 카드가 보일 때는 카드가 단추 노릇을 해요. 점은 카드가 없을 때만 초점을 받아요.
          tabIndex={labels ? -1 : 0}
          aria-hidden={labels || undefined}
          aria-label={`${item.title} ${action}`}
          title={labels ? undefined : item.title}
          // --i는 점마다 맥박 고리가 퍼지는 때를 엇갈리게 해요.
          style={{ '--i': index, ...(item.wire ? { '--dot': item.wire.color } : {}) } as CSSProperties}
          ref={(el) => {
            node(item.id).dot = el;
          }}
          onClick={() => onSelect(item.id)}
          // 들어올 때(enter)가 아니라 움직일 때 올려 둔 것으로 봐요. 카드가 닫혀 아래 것이 드러나면 가만히 있던 포인터에도 enter가 생겨서 테두리가 다시 그려져요.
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
